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

fn coletar_ott(client: &reqwest::blocking::Client, state: &str, limite: usize) -> (Vec<Alerta>, serde_json::Value) {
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
        };
        if !por_postid.contains_key(&chave) { novos += 1; }
        por_postid.insert(chave, alerta);
    }

    let mut todos: Vec<Alerta> = por_postid.into_values().collect();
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
            });
        }
        if (itens.len() as u64) >= total || data.is_empty() || pagina >= 10 { break; }
        pagina += 1;
    }
    itens.sort_by(|a, b| b.data.cmp(&a.data));
    println!("Fogo Cruzado {state}: {} ocorrencias ({} dias)", itens.len(), dias);
    itens
}

fn uma_coleta(args: &Args) {
    let client = cliente();
    let (ott, agregados) = coletar_ott(&client, &args.state, args.ott_limite);
    let fogo = coletar_fogo(&client, &args.state, args.fogo_dias);

    let dir = dados_dir();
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
