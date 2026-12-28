import "./style.css";
import type { Alerta, ArquivoAlertas, ArquivoOcorrencias, Resumo } from "./types";

// Leaflet vem do CDN (script classico no index.html); sem dependencia de runtime.
declare const L: any;

const app = document.querySelector<HTMLElement>("#app")!;
const base = import.meta.env.BASE_URL;
const ehMobile = () => window.matchMedia("(max-width: 760px)").matches;

const iconeBusca = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg>`;
const iconeLocate = `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="7"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="2.4" fill="currentColor" stroke="none"/></svg>`;
const iconeRecentrar = `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>`;

app.innerHTML = `
  <section id="mapa" aria-label="Mapa de ocorrências"></section>

  <aside class="painel${ehMobile() ? " recolhido" : ""}" id="painel" aria-label="Alertas recentes">
    <button class="alternar-painel" id="alternar-painel" aria-expanded="false" aria-label="Mostrar ou ocultar alertas"><i></i></button>
    <div class="painel-cab">
      <div class="titulo-linha">
        <h1>Onde tem tiroteio? <span>RJ</span></h1>
        <span class="ao-vivo"><i></i>ao vivo</span>
      </div>
      <p class="sub">OTT360 em tempo real + Fogo Cruzado no mapa</p>
      <p id="atualizado" class="atualizado">carregando dados…</p>
    </div>
    <section id="stats" class="stats" aria-label="Resumo"></section>
    <div class="busca">
      ${iconeBusca}
      <input id="busca" type="search" placeholder="Buscar bairro, cidade, tipo…" aria-label="Buscar">
    </div>
    <nav class="filtros" aria-label="Filtros">
      <button data-fonte="todos" class="ativo">Todos <span class="conta" id="conta-todos"></span></button>
      <button data-fonte="OTT360">OTT <span class="conta" id="conta-ott"></span></button>
      <button data-fonte="FogoCruzado">Fogo Cruzado <span class="conta" id="conta-fogo"></span></button>
    </nav>
    <ol id="lista" class="lista" aria-live="polite"><li class="item">Carregando alertas…</li></ol>
    <p id="vazio" class="vazio" hidden>Nenhum item com estes filtros.</p>
    <footer class="painel-rodape">
      Fontes: OTT360 (validação comunitária) e Instituto Fogo Cruzado (curadoria jornalística).
      Sem valor oficial — em emergência, afaste-se e ligue 190.
    </footer>
  </aside>

  <div class="controles">
    <div class="legenda" aria-hidden="true">
      <span><i class="ponto-fogo"></i>Fogo Cruzado (com coordenadas)</span>
      <span><i class="ponto-ott"></i>OTT (centro aproximado do bairro)</span>
    </div>
    <button class="botao-flutuante rotulo" id="btn-tema" title="Alternar mapa claro/escuro">Mapa claro</button>
    <button class="botao-flutuante" id="btn-locate" title="Ir para minha localização" aria-label="Ir para minha localização">${iconeLocate}</button>
    <button class="botao-flutuante" id="btn-recentrar" title="Enquadrar ocorrências" aria-label="Enquadrar ocorrências">${iconeRecentrar}</button>
    <div class="grupo-controles">
      <button id="zoom-in" aria-label="Aproximar">+</button>
      <button id="zoom-out" aria-label="Afastar">−</button>
    </div>
  </div>`;

// ---------- mapa (OSM; escuro via filtro CSS no tile pane, alternavel) ----------
const mapa = L.map("mapa", { zoomControl: false, attributionControl: true }).setView([-22.9, -43.2], 10);
mapa.attributionControl.setPrefix(false);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  maxZoom: 19,
}).addTo(mapa);
const camada = L.layerGroup().addTo(mapa);
const camadaOtt = L.layerGroup().addTo(mapa);
const marcadores = new Map<string, any>();
const marcadoresOtt = new Map<string, any>();
let temaEscuro = true;

function enquadrar(): void {
  const visivel = (fonte: string) => filtroFonte === "todos" || filtroFonte === fonte;
  const pontos = [
    ...(visivel("FogoCruzado") ? marcadores.values() : []),
    ...(visivel("OTT360") ? marcadoresOtt.values() : []),
  ].map((m) => m.getLatLng());
  if (!pontos.length) return;
  const limites = L.latLngBounds(pontos).pad(0.04);
  mapa.fitBounds(limites, {
    animate: false,
    paddingTopLeft: ehMobile() ? [24, 24] : [404, 24],
    paddingBottomRight: [24, 24],
  });
  // focos distantes (ex.: Marica, Itaguai) nao devem esvaziar o enquadramento
  if (mapa.getZoom() < 11) mapa.setZoom(11, { animate: false });
}

// ---------- helpers ----------
let itens: Alerta[] = [];
let filtroFonte = "todos";

function escapeHtml(s: string | null | undefined): string {
  return String(s ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;").replaceAll("'", "&#039;");
}

function rel(iso: string | null): string {
  if (!iso) return "";
  const min = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h}h`;
  return `há ${Math.floor(h / 24)}d`;
}

function fmtData(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

function chaveItem(i: Alerta): string {
  return String(i.postid ?? i.id ?? `${i.data}|${i.bairro}|${i.tipo}`);
}

function aplicarFiltroCamadas(): void {
  const mostra = (fonte: string, grupo: any) => {
    const quer = filtroFonte === "todos" || filtroFonte === fonte;
    const tem = mapa.hasLayer(grupo);
    if (quer && !tem) grupo.addTo(mapa);
    if (!quer && tem) mapa.removeLayer(grupo);
  };
  mostra("FogoCruzado", camada);
  mostra("OTT360", camadaOtt);
}

function renderizar(): void {
  aplicarFiltroCamadas();
  const busca = (document.querySelector<HTMLInputElement>("#busca")!.value || "").trim().toLowerCase();
  const visiveis = itens.filter((i) =>
    (filtroFonte === "todos" || i.fonte === filtroFonte) &&
    (!busca || [i.tipo, i.bairro, i.cidade, i.mais_info, i.endereco].filter(Boolean).join(" ").toLowerCase().includes(busca)));

  document.querySelector<HTMLElement>("#vazio")!.hidden = visiveis.length > 0;
  document.querySelector<HTMLElement>("#lista")!.innerHTML = visiveis.map((i) => `
    <li class="item${i.lat != null ? " com-geo" : ""}" tabindex="0" data-chave="${escapeHtml(chaveItem(i))}"
        data-lat="${i.lat ?? ""}" data-lng="${i.lng ?? ""}">
      <div class="meta">
        <span class="badge ${i.fonte === "FogoCruzado" ? "fogo" : "ott"}">${i.fonte === "FogoCruzado" ? "Fogo Cruzado" : "OTT"}</span>
        <span class="tipo">${escapeHtml(i.tipo || "Não identificado")}</span>
        <span class="quando" title="${fmtData(i.data)}">${rel(i.data)}</span>
      </div>
      <div class="local">${escapeHtml([i.bairro, i.cidade, i.uf].filter(Boolean).join(" — "))}${i.geo_aproximada ? " · centro aproximado" : ""}</div>
      ${i.mais_info ? `<div class="detalhe">${escapeHtml(i.mais_info).slice(0, 260)}</div>` : ""}
      ${i.endereco ? `<div class="detalhe">${escapeHtml(i.endereco)}</div>` : ""}
    </li>`).join("");

  document.querySelectorAll<HTMLElement>(".item.com-geo").forEach((el) => {
    const abrir = () => {
      const lat = parseFloat(el.dataset.lat || "0");
      const lng = parseFloat(el.dataset.lng || "0");
      mapa.flyTo([lat, lng], Math.max(mapa.getZoom(), 13));
      const marcador = marcadores.get(el.dataset.chave || "") ?? marcadoresOtt.get(el.dataset.chave || "");
      if (marcador) setTimeout(() => marcador.openPopup(), 450);
      document.querySelectorAll(".item.selecionado").forEach((x) => x.classList.remove("selecionado"));
      el.classList.add("selecionado");
      if (ehMobile()) alternarPainel(true);
    };
    el.addEventListener("click", abrir);
    el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); abrir(); } });
  });
}

async function carregar(enquadrarInicio = false): Promise<void> {
  const v = `?v=${Date.now()}`;
  const [resumo, ott, fogo] = await Promise.all([
    fetch(`${base}data/resumo.json${v}`).then((r) => r.json()) as Promise<Resumo>,
    fetch(`${base}data/alertas_ott.json${v}`).then((r) => r.json()).catch(() => ({ gerado_em: "", fonte: "", alertas: [] }) as ArquivoAlertas),
    fetch(`${base}data/ocorrencias_fogo.json${v}`).then((r) => r.json()).catch(() => ({ gerado_em: "", fonte: "", ocorrencias: [] }) as ArquivoOcorrencias),
  ]);
  itens = [...ott.alertas, ...fogo.ocorrencias]
    .sort((a, b) => String(b.data || "").localeCompare(String(a.data || "")));

  document.querySelector<HTMLElement>("#atualizado")!.textContent =
    "dados de " + new Date(resumo.gerado_em).toLocaleString("pt-BR") + " · atualiza sozinho";
  const stats: Array<[string, number | null]> = [
    ["OTT semana (RJ)", resumo.ott_semana],
    ["OTT mês", resumo.ott_mes],
    ["OTT ano", resumo.ott_ano],
    [`Fogo Cruzado (${resumo.fogo_periodo_dias}d)`, resumo.fogo_ocorrencias],
  ];
  document.querySelector<HTMLElement>("#stats")!.innerHTML = stats
    .map(([k, val]) => `<span class="chip">${k}: <strong>${val ?? "—"}</strong></span>`).join("");
  const definirConta = (id: string, n: number) => {
    document.querySelector<HTMLElement>(id)!.textContent = n ? `(${n})` : "";
  };
  definirConta("#conta-ott", ott.alertas.length);
  definirConta("#conta-fogo", fogo.ocorrencias.length);
  definirConta("#conta-todos", itens.length);

  camada.clearLayers();
  camadaOtt.clearLayers();
  marcadores.clear();
  marcadoresOtt.clear();
  for (const o of fogo.ocorrencias) {
    if (o.lat == null || o.lng == null) continue;
    const marcador = L.circleMarker([o.lat, o.lng], {
      radius: 7, weight: 2, color: "#fff", fillColor: "#f0402e", fillOpacity: .92,
    })
      .bindTooltip(`<strong>${escapeHtml(o.tipo || "")}</strong><br>${escapeHtml([o.bairro, o.cidade].filter(Boolean).join(" — "))}`, { direction: "top", offset: [0, -8] })
      .bindPopup(`<strong>${escapeHtml(o.tipo || "Não identificado")}</strong><br>${escapeHtml([o.bairro, o.cidade, o.uf].filter(Boolean).join(" — "))}<br>${o.endereco ? escapeHtml(o.endereco) + "<br>" : ""}${fmtData(o.data)} · ${rel(o.data)}`)
      .addTo(camada);
    marcadores.set(chaveItem(o), marcador);
  }
  // OTT: centroide aproximado do bairro (geo_aproximada) — pino laranja tracejado
  for (const o of ott.alertas) {
    if (o.lat == null || o.lng == null) continue;
    const marcador = L.circleMarker([o.lat, o.lng], {
      radius: 6, weight: 2, dashArray: "3 3", color: "#fff", fillColor: "#f5a50a", fillOpacity: .8,
    })
      .bindTooltip(`<strong>OTT · ${escapeHtml(o.tipo || "")}</strong><br>${escapeHtml(o.bairro || "")} (centro aproximado)`, { direction: "top", offset: [0, -8] })
      .bindPopup(`<strong>OTT · ${escapeHtml(o.tipo || "Não identificado")}</strong><br>${escapeHtml([o.bairro, o.cidade, o.uf].filter(Boolean).join(" — "))} (centro aproximado)<br>${fmtData(o.data)} · ${rel(o.data)}${o.mais_info ? "<br>" + escapeHtml(o.mais_info).slice(0, 220) : ""}`)
      .addTo(camadaOtt);
    marcadoresOtt.set(chaveItem(o), marcador);
  }
  if (enquadrarInicio) enquadrar();
  renderizar();
}

// ---------- painel mobile / controles ----------
function alternarPainel(recolher?: boolean): void {
  const painel = document.querySelector<HTMLElement>("#painel")!;
  const botao = document.querySelector<HTMLButtonElement>("#alternar-painel")!;
  const vaiRecolher = recolher ?? !painel.classList.contains("recolhido");
  painel.classList.toggle("recolhido", vaiRecolher);
  botao.setAttribute("aria-expanded", String(!vaiRecolher));
}
document.querySelector<HTMLButtonElement>("#alternar-painel")!.addEventListener("click", () => alternarPainel());
if (ehMobile()) alternarPainel(true);

document.querySelectorAll<HTMLButtonElement>(".filtros button").forEach((b) => {
  b.addEventListener("click", () => {
    document.querySelectorAll(".filtros button").forEach((x) => x.classList.remove("ativo"));
    b.classList.add("ativo");
    filtroFonte = b.dataset.fonte || "todos";
    renderizar();
    enquadrar();
  });
});
document.querySelector<HTMLInputElement>("#busca")!.addEventListener("input", renderizar);

document.querySelector<HTMLButtonElement>("#zoom-in")!.addEventListener("click", () => mapa.zoomIn());
document.querySelector<HTMLButtonElement>("#zoom-out")!.addEventListener("click", () => mapa.zoomOut());
document.querySelector<HTMLButtonElement>("#btn-recentrar")!.addEventListener("click", enquadrar);
document.querySelector<HTMLButtonElement>("#btn-tema")!.addEventListener("click", (e) => {
  temaEscuro = !temaEscuro;
  document.body.classList.toggle("mapa-claro", !temaEscuro);
  (e.currentTarget as HTMLButtonElement).textContent = temaEscuro ? "Mapa claro" : "Mapa escuro";
});
document.querySelector<HTMLButtonElement>("#btn-locate")!.addEventListener("click", () => {
  navigator.geolocation?.getCurrentPosition(
    (pos) => mapa.flyTo([pos.coords.latitude, pos.coords.longitude], 14),
    () => {},
    { enableHighAccuracy: true, timeout: 8000 },
  );
});

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register(`${base}sw.js`).catch(() => {});
}

carregar(true).catch((e: unknown) => {
  document.querySelector<HTMLElement>("#atualizado")!.textContent =
    "erro ao carregar dados: " + (e instanceof Error ? e.message : String(e));
});
setInterval(() => { carregar().catch(() => {}); }, 60000);
