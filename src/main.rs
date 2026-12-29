//! Coletor de dados OTT360 (tempo real) + Fogo Cruzado.
//!
//! Grava snapshots JSON em docs/data/ ( versionados no repo; o app do
//! GitHub Pages le esses arquivos ). Sem login: OTT via API do app
//! (area_report.php) e Fogo Cruzado via API publica (header x-api-secret).
//!
//! Uso:
//!   cargo run --release                     # uma coleta (OTT RJ + Fogo 7 dias)
//!   cargo run --release -- --intervalo 30   # polling continuo a cada 30s
//!   cargo run --release -- --state SP --fogo-dias 2

use chrono::Datelike;
use serde::{Deserialize, Serialize};
use serde_json::json;
use std::path::PathBuf;
use std::time::Duration;

const OTT_AREA_REPORT: &str = "https://ondetemtiroteio.com/public/ott-admin/api/area_report.php";
const FOGO_BASE: &str = "https://api-service.fogocruzado.org.br/api/v2";
const FOGO_SECRET_FALLBACK: &str = "3x4Aur@ircW4Pg@bOi55w3QOx6BjrLC*f47xV5aGGFtMEfn0^I";
const UA: &str = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120 Safari/537.36";

#[derive(Clone, Serialize, Deserialize)]
struct Alerta {
    fonte: String,
    id: Option<serde_json::Value>,
    postid: Option<String>,
    tipo: Option<String>,
    tipo_codigo: Option<String>,
    data: Option<String>,
    cidade: Option<String>,
    bairro: Option<String>,
    uf: Option<String>,
    endereco: Option<String>,
    lat: Option<f64>,
    lng: Option<f64>,
    evento: Option<String>,
    mais_info: Option<String>,
    acao_policial: Option<bool>,
    /// true quando lat/lng e o centroide aproximado do bairro (alertas OTT)
    geo_aproximada: Option<bool>,
}

#[derive(Clone, PartialEq, Serialize, Deserialize)]
struct BairroInfo {
    lat: f64,
    lng: f64,
    fonte: String,
}

/// Normaliza municipio/bairro p/ chave do cache: minusculas, sem acentos.
/// Equivale ao dobrar() usado na semente (docs/data/bairros.json).
fn dobrar(s: &str) -> String {
    let dobrado: String = s.to_lowercase().chars().map(|c| match c {
        'á' | 'à' | 'â' | 'ã' | 'ä' | 'å' => 'a',
        'é' | 'è' | 'ê' | 'ë' => 'e',
        'í' | 'ì' | 'î' | 'ï' => 'i',
        'ó' | 'ò' | 'ô' | 'õ' | 'ö' => 'o',
        'ú' | 'ù' | 'û' | 'ü' => 'u',
        'ç' => 'c',
        'ñ' => 'n',
        _ => c,
    }).collect();
    dobrado.split_whitespace().collect::<Vec<_>>().join(" ")
}

fn chave_bairro(municipio: &str, bairro: &str) -> String {
    format!("{}|{}", dobrar(municipio), dobrar(bairro))
}

type CacheBairros = std::collections::BTreeMap<String, BairroInfo>;

fn carregar_bairros(path: &std::path::Path) -> CacheBairros {
    ler_json::<serde_json::Value>(path)
        .and_then(|v| v.get("bairros").cloned())
        .and_then(|v| serde_json::from_value(v).ok())
        .unwrap_or_default()
}

fn salvar_bairros(path: &std::path::Path, cache: &CacheBairros) {
    salvar_json(path, &json!({
        "gerado_em": chrono::Utc::now().to_rfc3339(),
        "nota": "Centroide aproximado por bairro+municipio p/ plotar alertas OTT no mapa. Fontes: fogo-centroide (mediana das ocorrencias), nominatim (geocoder OSM).",
        "bairros": serde_json::to_value(cache).unwrap(),
    }));
}

/// Geocoder OSM (Nominatim): 1 req/s por politica — quem chama deve dormir entre consultas.
fn geocodificar(client: &reqwest::blocking::Client, bairro: &str, municipio: &str, uf: &str) -> Option<(f64, f64)> {
    let resp: serde_json::Value = client
        .get("https://nominatim.openstreetmap.org/search")
        .query(&[("q", format!("{bairro}, {municipio}, {uf}")), ("format", "json".into()), ("limit", "1".into())])
        .send().ok()?.error_for_status().ok()?.json().ok()?;
    let primeiro = resp.as_array()?.first()?;
    let lat: f64 = primeiro.get("lat")?.as_str()?.parse().ok()?;
    let lng: f64 = primeiro.get("lon")?.as_str()?.parse().ok()?;
    Some((lat, lng))
}

#[derive(Default)]
struct Args {
    state: String,
    fogo_dias: i64,
    intervalo: Option<u64>,
    ott_limite: usize,
}

fn parse_args() -> Args {
    let mut a = Args { state: "RJ".into(), fogo_dias: 7, intervalo: None, ott_limite: 500 };
    let mut it = std::env::args().skip(1);
    while let Some(arg) = it.next() {
        match arg.as_str() {
            "--state" => a.state = it.next().unwrap_or_else(|| "RJ".into()),
            "--fogo-dias" => a.fogo_dias = it.next().and_then(|v| v.parse().ok()).unwrap_or(7),
            "--intervalo" => a.intervalo = it.next().and_then(|v| v.parse().ok()),
            "--ott-limite" => a.ott_limite = it.next().and_then(|v| v.parse().ok()).unwrap_or(500),
            "-h" | "--help" => {
                println!("uso: ott-coletor [--state RJ] [--fogo-dias 7] [--intervalo 30] [--ott-limite 500]");
                std::process::exit(0);
            }
            _ => eprintln!("argumento ignorado: {arg}"),
        }
    }
    a
}

fn cliente() -> reqwest::blocking::Client {
    reqwest::blocking::Client::builder()
        .user_agent(UA)
        .connect_timeout(Duration::from_secs(15))
        .timeout(Duration::from_secs(30))
        .build()
        .expect("cliente http")
}

fn data_do_postid(postid: &str) -> Option<String> {
    let ms: i64 = postid.rsplit('-').next()?.parse().ok()?;
    chrono::DateTime::from_timestamp_millis(ms).map(|d| d.to_rfc3339())
}

fn dados_dir() -> PathBuf {
    let dir = PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("docs/data");
    std::fs::create_dir_all(&dir).expect("criar docs/data");
    dir
}

fn ler_json<T: for<'de> Deserialize<'de>>(path: &std::path::Path) -> Option<T> {
    let txt = std::fs::read_to_string(path).ok()?;
    serde_json::from_str(&txt).ok()
}

fn salvar_json(path: &std::path::Path, valor: &serde_json::Value) {
    let txt = serde_json::to_string_pretty(valor).expect("serializar");
    std::fs::write(path, txt + "\n").expect("escrever json");
    println!("gravado {}", path.display());
}

// ---------- OTT360 (area_report) ----------

fn coletar_ott(client: &reqwest::blocking::Client, state: &str, limite: usize, cache: &mut CacheBairros) -> (Vec<Alerta>, serde_json::Value) {
    let dir = dados_dir();
    let path = dir.join("alertas_ott.json");

    let resp: serde_json::Value = client
        .post(OTT_AREA_REPORT)
        .json(&json!({"state": state, "bairro": "", "municipio": "", "tipos": []}))
        .send()
        .and_then(|r| r.error_for_status())
        .and_then(|r| r.json())
        .expect("resposta OTT area_report");

    let recentes = resp.get("alerts").and_then(|a| a.get("recent")).and_then(|r| r.as_array()).cloned().unwrap_or_default();

    // mescla com o historico ja commitado, deduplicando por postid
    let mut por_postid: std::collections::HashMap<String, Alerta> = HashMap::new();
    let anteriores: Vec<Alerta> = ler_json::<serde_json::Value>(&path)
        .and_then(|v| v.get("alertas").cloned())
        .and_then(|v| serde_json::from_value(v).ok())
        .unwrap_or_default();
    for a in anteriores {
        if let Some(p) = &a.postid { por_postid.insert(p.clone(), a); }
    }
    let mut novos = 0;
    for item in &recentes {
        let postid = item.get("postid").and_then(|v| v.as_str()).map(|s| s.to_string());
        let chave = postid.clone().unwrap_or_else(|| format!("id-{}", item.get("id").map(|v| v.to_string()).unwrap_or_default()));
        let alerta = Alerta {
            fonte: "OTT360".into(),
            id: item.get("id").cloned(),
            postid: postid.clone(),
            tipo: item.get("ocorrencia").and_then(|v| v.as_str()).map(|s| s.to_string()),
            tipo_codigo: item.get("tipo").and_then(|v| v.as_str()).map(|s| s.to_string()),
            data: postid.as_deref().and_then(data_do_postid),
            cidade: item.get("municipio").and_then(|v| v.as_str()).map(|s| s.to_string()),
            bairro: item.get("bairro").and_then(|v| v.as_str()).map(|s| s.to_string()),
            uf: item.get("state").and_then(|v| v.as_str()).map(|s| s.to_string()).or_else(|| Some(state.to_string())),
            endereco: None,
            lat: None,
            lng: None,
            evento: item.get("eventname").and_then(|v| v.as_str()).map(|s| s.to_string()),
            mais_info: item.get("moreinfo").and_then(|v| v.as_str()).map(|s| s.to_string()),
            acao_policial: None,
            geo_aproximada: None,
        };
        let mut alerta = alerta;
        // Sem coordenadas na API: anexa o centroide do bairro (cache/Fogo/Nominatim).
        if let (Some(mun), Some(bairro)) = (alerta.cidade.clone(), alerta.bairro.clone()) {
            let chave = chave_bairro(&mun, &bairro);
            if !cache.contains_key(&chave) {
                if let Some((lat, lng)) = geocodificar(client, &bairro, &mun, state) {
                    cache.insert(chave.clone(), BairroInfo { lat, lng, fonte: "nominatim".into() });
                    println!("geocodificado (nominatim): {mun}|{bairro} -> {lat},{lng}");
                    std::thread::sleep(Duration::from_millis(1100)); // politica Nominatim: <=1 req/s
                }
            }
            if let Some(info) = cache.get(&chave) {
                alerta.lat = Some(info.lat);
                alerta.lng = Some(info.lng);
                alerta.geo_aproximada = Some(true);
            }
        }
        if !por_postid.contains_key(&chave) { novos += 1; }
        por_postid.insert(chave, alerta);
    }

    let mut todos: Vec<Alerta> = por_postid.into_values().collect();
    // historico antigo tambem ganha o centroide (cache), sem novas consultas
    for a in &mut todos {
        if a.lat.is_none() {
            if let (Some(mun), Some(bairro)) = (a.cidade.clone(), a.bairro.clone()) {
                if let Some(info) = cache.get(&chave_bairro(&mun, &bairro)) {
                    a.lat = Some(info.lat);
                    a.lng = Some(info.lng);
                    a.geo_aproximada = Some(true);
                }
            }
        }
    }
    todos.sort_by(|a, b| b.data.cmp(&a.data).then_with(|| format!("{:?}", b.id).cmp(&format!("{:?}", a.id))));
    todos.truncate(limite);
    println!("OTT {state}: recentes={} novos={novos} total_armazenado={}", recentes.len(), todos.len());

    salvar_json(&path, &json!({
        "gerado_em": chrono::Utc::now().to_rfc3339(),
        "fonte": "OTT360 via area_report.php (API do app)",
        "alertas": serde_json::to_value(&todos).unwrap(),
    }));
    (todos, resp.get("alerts").cloned().unwrap_or(serde_json::Value::Null))
}

use std::collections::HashMap;

// ---------- Fogo Cruzado ----------

fn fogo_get(client: &reqwest::blocking::Client, path: &str, params: &[(&str, String)]) -> serde_json::Value {
    let secret = std::env::var("FOGO_API_SECRET").unwrap_or_else(|_| FOGO_SECRET_FALLBACK.to_string());
    let resp = client
        .get(format!("{FOGO_BASE}{path}"))
        .query(params)
        .header("x-api-secret", secret)
        .send()
        .and_then(|r| r.error_for_status())
        .and_then(|r| r.json())
        .unwrap_or_else(|e| panic!("Fogo Cruzado {path}: {e}"));
    resp
}

fn coletar_fogo(client: &reqwest::blocking::Client, state: &str, dias: i64) -> Vec<Alerta> {
    // UUID da UF via /states (RJ tem fallback conhecido)
    let states = fogo_get(client, "/states", &[]);
    let id_state = states
        .get("data").and_then(|d| d.as_array())
        .and_then(|arr| arr.iter().find(|s| s.get("name").and_then(|n| n.as_str()).map(|n| n.contains("Rio de Janeiro") || n == state).unwrap_or(false)))
        .and_then(|s| s.get("id")).and_then(|v| v.as_str())
        .unwrap_or("b112ffbe-17b3-4ad0-8f2a-2038745d1d14")
        .to_string();

    let agora = chrono::Utc::now();
    let inicial = (agora - chrono::Duration::days(dias)).format("%Y-%m-%d").to_string();
    let finall = agora.format("%Y-%m-%d").to_string();

    let mut itens: Vec<Alerta> = Vec::new();
    let mut pagina = 1u32;
    loop {
        let payload = fogo_get(client, "/occurrences", &[
            ("idState", id_state.clone()),
            ("initialdate", inicial.clone()),
            ("finaldate", finall.clone()),
            ("page", pagina.to_string()),
            ("take", "100".into()),
        ]);
        let data = payload.get("data").and_then(|d| d.as_array()).cloned().unwrap_or_default();
        let total = payload.get("pageMeta").and_then(|m| m.get("itemCount")).and_then(|v| v.as_u64()).unwrap_or(0);
        for o in &data {
            itens.push(Alerta {
                fonte: "FogoCruzado".into(),
                id: o.get("id").cloned(),
                postid: None,
                tipo: o.get("contextInfo").and_then(|c| c.get("mainReason")).and_then(|m| m.get("name")).and_then(|v| v.as_str()).map(|s| s.to_string()),
                tipo_codigo: None,
                data: o.get("date").and_then(|v| v.as_str()).map(|s| s.to_string()),
                cidade: o.get("city").and_then(|c| c.get("name")).and_then(|v| v.as_str()).map(|s| s.to_string()),
                bairro: o.get("neighborhood").and_then(|c| c.get("name")).and_then(|v| v.as_str()).map(|s| s.to_string()),
                uf: Some(state.to_string()),
                endereco: o.get("address").and_then(|v| v.as_str()).map(|s| s.to_string()),
                lat: o.get("latitude").and_then(|v| v.as_str()).and_then(|v| v.parse().ok()),
                lng: o.get("longitude").and_then(|v| v.as_str()).and_then(|v| v.parse().ok()),
                evento: None,
                mais_info: None,
                acao_policial: o.get("policeAction").and_then(|v| v.as_bool()),
                geo_aproximada: None,
            });
        }
        if (itens.len() as u64) >= total || data.is_empty() || pagina >= 10 { break; }
        pagina += 1;
    }
    itens.sort_by(|a, b| b.data.cmp(&a.data));
    println!("Fogo Cruzado {state}: {} ocorrencias ({} dias)", itens.len(), dias);
    itens
}

/// Mediana de lat/lng por bairro a partir das ocorrencias do Fogo (coords reais).
fn adicionar_centroides_fogo(cache: &mut CacheBairros, fogo: &[Alerta]) {
    let mut grupos: std::collections::BTreeMap<String, (Vec<f64>, Vec<f64>)> = Default::default();
    for o in fogo {
        if let (Some(lat), Some(lng), Some(mun), Some(bairro)) = (o.lat, o.lng, &o.cidade, &o.bairro) {
            let g = grupos.entry(chave_bairro(mun, bairro)).or_default();
            g.0.push(lat);
            g.1.push(lng);
        }
    }
    let mediana = |v: &mut Vec<f64>| {
        v.sort_by(|a, b| a.partial_cmp(b).unwrap_or(std::cmp::Ordering::Equal));
        v[v.len() / 2]
    };
    for (chave, (mut lats, mut lngs)) in grupos {
        cache.entry(chave).or_insert(BairroInfo {
            lat: mediana(&mut lats),
            lng: mediana(&mut lngs),
            fonte: "fogo-centroide".into(),
        });
    }
}

/// Arquivo mensal deduplicado (docs/data/arquivo/AAAA-MM.json): base do
/// historico consultado pelo app (heatmap 30 dias, ficha do bairro).
fn atualizar_arquivo(dir: &std::path::Path, alertas: &[Alerta]) {
    let mut por_mes: std::collections::BTreeMap<String, std::collections::BTreeMap<String, serde_json::Value>> = Default::default();
    for a in alertas {
        let Some(data) = &a.data else { continue };
        if data.len() < 7 || !data.is_ascii() || data.as_bytes().get(4) != Some(&b'-') { continue; }
        if a.lat.is_none() && a.bairro.is_none() { continue; }
        let idk = a.postid.clone().unwrap_or_else(|| a.id.as_ref().map(|v| v.to_string()).unwrap_or_default());
        if idk.is_empty() { continue; }
        por_mes.entry(data[..7].to_string()).or_default().insert(
            format!("{}:{}", a.fonte, idk),
            json!({
                "id": idk, "fonte": a.fonte, "tipo": a.tipo, "ts": a.data,
                "bairro": a.bairro, "cidade": a.cidade, "lat": a.lat, "lng": a.lng,
                "aprox": a.geo_aproximada.unwrap_or(false),
            }),
        );
    }
    for (mes, novos) in por_mes {
        let caminho = dir.join("arquivo").join(format!("{mes}.json"));
        if let Some(pai) = caminho.parent() { let _ = std::fs::create_dir_all(pai); }
        let mut mapa: std::collections::BTreeMap<String, serde_json::Value> = ler_json::<serde_json::Value>(&caminho)
            .and_then(|v| v.get("itens").cloned())
            .and_then(|v| serde_json::from_value::<Vec<serde_json::Value>>(v).ok())
            .unwrap_or_default()
            .into_iter()
            .map(|it| (format!("{}:{}", it.get("fonte").and_then(|v| v.as_str()).unwrap_or(""), it.get("id").and_then(|v| v.as_str()).unwrap_or("")), it))
            .collect();
        for (k, v) in novos { mapa.insert(k, v); }
        let mut itens: Vec<serde_json::Value> = mapa.into_values().collect();
        itens.sort_by(|x, y| y.get("ts").and_then(|v| v.as_str()).unwrap_or("").cmp(x.get("ts").and_then(|v| v.as_str()).unwrap_or("")));
        let novo = json!({ "fonte": "Arquivo Radar RJ (coleta continua, dedupe por fonte:id)", "itens": itens });
        if ler_json::<serde_json::Value>(&caminho).as_ref() != Some(&novo) {
            salvar_json(&caminho, &novo);
        }
    }
}

const ISP_INDICADORES: [(&str, &str); 6] = [
    ("roubo_rua", "Roubos de rua"),
    ("roubo_celular", "Roubo de celular"),
    ("total_roubos", "Total de roubos"),
    ("hom_doloso", "Homicídios dolosos"),
    ("hom_por_interv_policial", "Mortes por intervenção policial"),
    ("letalidade_violenta", "Letalidade violenta"),
];

fn csv_campos(linha: &str) -> Vec<String> {
    linha.split(';').map(|f| f.trim().trim_start_matches('\u{feff}').trim().trim_matches('"').trim().to_string()).collect()
}

/// ISP-RJ: estatistica mensal oficial por area de delegacia (CISP), agregada
/// por bairro via arquivo de mapeamento. Baixa os CSVs so quando o mes de
/// referencia (mes anterior fechado) muda.
fn atualizar_isp(client: &reqwest::blocking::Client, dir: &std::path::Path) {
    let caminho = dir.join("isp_bairros.json");
    let agora = chrono::Utc::now();
    let (ea, em) = if agora.month() == 1 { (agora.year() - 1, 12) } else { (agora.year(), agora.month() - 1) };
    let referencia = format!("{ea}-{em:02}");
    if let Some(atual) = ler_json::<serde_json::Value>(&caminho) {
        if atual.get("referencia").and_then(|v| v.as_str()) == Some(referencia.as_str()) {
            println!("ISP em dia ({referencia})");
            return;
        }
    }
    let baixar = |url: &str, secs: u64| -> Option<String> {
        match client.get(url).timeout(Duration::from_secs(secs)).send().and_then(|r| r.error_for_status()).and_then(|r| r.text()) {
            Ok(t) => Some(t),
            Err(e) => { eprintln!("ISP download {url}: {e}"); None }
        }
    };
    let (Some(base_txt), Some(map_txt)) = (
        baixar("https://www.ispdados.rj.gov.br/Arquivos/BaseDPEvolucaoMensalCisp.csv", 240),
        baixar("https://www.ispdados.rj.gov.br/Arquivos/Relacao_RISPxAISPxCISP.csv", 120),
    ) else { return };

    let mut linhas = base_txt.lines();
    let cab = csv_campos(linhas.next().unwrap_or(""));
    let col = |nome: &str| cab.iter().position(|c| c == nome);
    let (Some(i_cisp), Some(i_mes), Some(i_ano)) = (col("cisp"), col("mes"), col("ano")) else {
        eprintln!("ISP base: colunas nao encontradas");
        return;
    };
    let ind_idx: Vec<Option<usize>> = ISP_INDICADORES.iter().map(|(c, _)| col(c)).collect();

    let mut por_cisp: std::collections::BTreeMap<String, std::collections::BTreeMap<i64, Vec<i64>>> = Default::default();
    let mut max_mi = 0i64;
    for linha in linhas {
        if linha.trim().is_empty() { continue; }
        let f = csv_campos(linha);
        let Some(cisp) = f.get(i_cisp) else { continue };
        let Some(mes) = f.get(i_mes).and_then(|v| v.parse::<i64>().ok()) else { continue };
        let Some(ano) = f.get(i_ano).and_then(|v| v.parse::<i64>().ok()) else { continue };
        let mi = ano * 12 + (mes - 1);
        max_mi = max_mi.max(mi);
        let valores: Vec<i64> = ind_idx.iter().map(|idx| idx.and_then(|i| f.get(i)).and_then(|v| v.parse::<f64>().ok()).map(|v| v.round() as i64).unwrap_or(0)).collect();
        por_cisp.entry(cisp.clone()).or_default().insert(mi, valores);
    }
    let min_mi = max_mi - 11;

    let mut linhas2 = map_txt.lines();
    let cab2 = csv_campos(linhas2.next().unwrap_or(""));
    let col2 = |nome: &str| cab2.iter().position(|c| c == nome);
    let (Some(m_cisp), Some(m_unid), Some(m_mun)) = (col2("CISP"), col2("Unidade Territorial"), col2("Município")) else {
        eprintln!("ISP mapeamento: colunas nao encontradas");
        return;
    };
    let mut por_bairro: std::collections::BTreeMap<String, std::collections::BTreeMap<i64, Vec<i64>>> = Default::default();
    for linha in linhas2 {
        if linha.trim().is_empty() { continue; }
        let f = csv_campos(linha);
        let (Some(cisp), Some(unid), Some(mun)) = (f.get(m_cisp), f.get(m_unid), f.get(m_mun)) else { continue };
        let Some(serie) = por_cisp.get(cisp) else { continue };
        for bairro in unid.split(',') {
            let bairro = bairro.trim().trim_end_matches(" (parte)").trim();
            if bairro.is_empty() { continue; }
            let chave = chave_bairro(mun, bairro);
            let meses = por_bairro.entry(chave).or_default();
            for (mi, valores) in serie {
                if *mi < min_mi { continue; }
                let e = meses.entry(*mi).or_insert_with(|| vec![0; ISP_INDICADORES.len()]);
                for (i, v) in valores.iter().enumerate() { e[i] += v; }
            }
        }
    }

    let bairros = por_bairro.into_iter().map(|(chave, meses)| {
        (chave, json!({ "meses": meses.into_iter().map(|(mi, valores)| json!({ "ano": mi / 12, "mes": mi % 12 + 1, "valores": valores })).collect::<Vec<_>>() }))
    }).collect::<serde_json::Map<_, _>>();
    salvar_json(&caminho, &json!({
        "gerado_em": chrono::Utc::now().to_rfc3339(),
        "fonte": "ISP-RJ (ispdados.rj.gov.br) — registros mensais por delegacia (CISP), agregados por bairro",
        "referencia": referencia,
        "indicadores": ISP_INDICADORES.iter().map(|(c, n)| json!({ "codigo": c, "nome": n })).collect::<Vec<_>>(),
        "bairros": bairros,
    }));
}

fn coletar_pares(v: &serde_json::Value, out: &mut Vec<(f64, f64)>) {
    if let serde_json::Value::Array(arr) = v {
        if arr.len() == 2 {
            if let (Some(x), Some(y)) = (arr[0].as_f64(), arr[1].as_f64()) {
                out.push((y, x));
                return;
            }
        }
        for item in arr { coletar_pares(item, out); }
    }
}

/// Utilidade publica: alertas meteorologicos vigentes do INMET para o RJ.
fn atualizar_utilidade(client: &reqwest::blocking::Client, dir: &std::path::Path, cache: &CacheBairros) {
    let txt = match client.get("https://apiprevmet3.inmet.gov.br/avisos/ativos").send().and_then(|r| r.error_for_status()).and_then(|r| r.text()) {
        Ok(t) => t,
        Err(e) => { eprintln!("INMET: {e}"); return; }
    };
    let v: serde_json::Value = match serde_json::from_str(&txt) {
        Ok(v) => v,
        Err(e) => { eprintln!("INMET parse: {e}"); return; }
    };
    let mut alertas = Vec::new();
    let mut vistos: Vec<String> = Vec::new();
    for secao in ["hoje", "futuro"] {
        for a in v.get(secao).and_then(|s| s.as_array()).cloned().unwrap_or_default() {
            let estados = a.get("estados").and_then(|s| s.as_str()).unwrap_or("");
            if !estados.split(',').any(|e| e.trim() == "Rio de Janeiro") { continue; }
            let id = format!("inmet-{}", a.get("id").and_then(|i| i.as_i64()).unwrap_or(0));
            if vistos.contains(&id) { continue; }
            vistos.push(id.clone());
            let municipios: Vec<String> = a.get("municipios").and_then(|m| m.as_str()).unwrap_or("")
                .split(',')
                .filter_map(|m| {
                    let m = m.trim();
                    let nome = m.split(" - RJ").next()?.trim();
                    if nome.is_empty() || !m.contains(" - RJ") { None } else { Some(nome.to_string()) }
                })
                .collect();
            // Centroide: media dos pontos do municipio no cache de bairros;
            // sem cache, media dos vertices do poligono do alerta.
            let centroide = municipios.iter().find_map(|mun| {
                let prefixo = format!("{}|", dobrar(mun));
                let pts: Vec<&BairroInfo> = cache.iter().filter(|(k, _)| k.starts_with(&prefixo)).map(|(_, v)| v).collect();
                if pts.is_empty() { None } else {
                    Some((pts.iter().map(|p| p.lat).sum::<f64>() / pts.len() as f64, pts.iter().map(|p| p.lng).sum::<f64>() / pts.len() as f64))
                }
            });
            let poligono = a.get("poligono").and_then(|p| p.as_str()).and_then(|s| serde_json::from_str::<serde_json::Value>(s).ok());
            let mut pares = Vec::new();
            if let Some(p) = &poligono { coletar_pares(p, &mut pares); }
            let centroide = centroide.or_else(|| {
                if pares.is_empty() { None } else {
                    Some((pares.iter().map(|p| p.0).sum::<f64>() / pares.len() as f64, pares.iter().map(|p| p.1).sum::<f64>() / pares.len() as f64))
                }
            });
            let riscos = match a.get("riscos") {
                Some(serde_json::Value::Array(arr)) => arr.iter().filter_map(|r| r.as_str()).collect::<Vec<_>>().join(" "),
                Some(serde_json::Value::String(s)) => s.clone(),
                _ => String::new(),
            };
            let inicio = a.get("inicio").and_then(|i| i.as_str()).filter(|s| !s.is_empty())
                .map(|s| s.to_string())
                .or_else(|| a.get("data_inicio").and_then(|d| d.as_str()).map(|s| s.to_string()));
            alertas.push(json!({
                "id": id,
                "titulo": a.get("descricao").and_then(|d| d.as_str()),
                "severidade": a.get("severidade").and_then(|s| s.as_str()),
                "cor": a.get("aviso_cor").and_then(|c| c.as_str()),
                "detalhes": riscos,
                "inicio": inicio,
                "fim": a.get("fim").and_then(|f| f.as_str()).or_else(|| a.get("data_fim").and_then(|d| d.as_str())),
                "municipios": municipios,
                "lat": centroide.map(|c| c.0),
                "lng": centroide.map(|c| c.1),
            }));
        }
    }
    println!("INMET RJ: {} alertas vigentes", alertas.len());
    salvar_json(&dir.join("utilidade.json"), &json!({
        "gerado_em": chrono::Utc::now().to_rfc3339(),
        "fonte": "INMET (apiprevmet3.inmet.gov.br/avisos/ativos)",
        "alertas": alertas,
    }));
}

fn uma_coleta(args: &Args) {
    let client = cliente();
    let dir = dados_dir();

    // Fogo primeiro: as coordenadas reais dele viram centroide p/ os bairros do OTT.
    let fogo = coletar_fogo(&client, &args.state, args.fogo_dias);
    let mut cache = carregar_bairros(&dir.join("bairros.json"));
    let cache_antes = cache.clone();
    adicionar_centroides_fogo(&mut cache, &fogo);

    let (ott, agregados) = coletar_ott(&client, &args.state, args.ott_limite, &mut cache);
    if cache != cache_antes {
        salvar_bairros(&dir.join("bairros.json"), &cache);
    }
    let com_geo = ott.iter().filter(|a| a.lat.is_some()).count();
    println!("OTT com centroide do bairro: {com_geo}/{}", ott.len());
    salvar_json(&dir.join("ocorrencias_fogo.json"), &json!({
        "gerado_em": chrono::Utc::now().to_rfc3339(),
        "fonte": "Fogo Cruzado (api-service.fogocruzado.org.br)",
        "ocorrencias": serde_json::to_value(&fogo).unwrap(),
    }));
    salvar_json(&dir.join("resumo.json"), &json!({
        "gerado_em": chrono::Utc::now().to_rfc3339(),
        "uf": args.state,
        "ott_alertas_armazenados": ott.len(),
        "ott_semana": agregados.get("week_total"),
        "ott_mes": agregados.get("month_total"),
        "ott_ano": agregados.get("year_total"),
        "fogo_ocorrencias": fogo.len(),
        "fogo_periodo_dias": args.fogo_dias,
    }));
    let mut todos_arquivo = fogo.clone();
    todos_arquivo.extend(ott.iter().cloned());
    atualizar_arquivo(&dir, &todos_arquivo);
    atualizar_isp(&client, &dir);
    atualizar_utilidade(&client, &dir, &cache);
}

fn main() {
    let args = parse_args();
    match args.intervalo {
        Some(seg) => {
            println!("polling a cada {seg}s (Ctrl+C para parar)");
            loop {
                uma_coleta(&args);
                std::thread::sleep(Duration::from_secs(seg));
            }
        }
        None => uma_coleta(&args),
    }
}
