import "./style.css";
import type { Alerta, ArquivoAlertas, ArquivoOcorrencias, Resumo } from "./types";

// Leaflet vem do CDN (script classico no index.html), como no mac-cifras/web
// este app tambem nao tem dependencia de runtime alem do CDN do mapa.
declare const L: any;

const app = document.querySelector<HTMLElement>("#app")!;
const base = import.meta.env.BASE_URL;

app.innerHTML = `
  <header>
    <div>
      <h1>Onde tem tiroteio? <span>RJ</span></h1>
      <p class="sub">OTT360 em tempo real + Fogo Cruzado georreferenciado</p>
    </div>
    <p id="atualizado" class="atualizado">carregando dados…</p>
  </header>
  <section id="stats" class="stats" aria-label="Resumo"></section>
  <nav class="filtros" aria-label="Filtros">
    <button data-fonte="todos" class="ativo">Todos</button>
    <button data-fonte="OTT360">OTT tempo real</button>
    <button data-fonte="FogoCruzado">Fogo Cruzado (mapa)</button>
    <input id="busca" type="search" placeholder="Buscar bairro, cidade, tipo…" aria-label="Buscar">
  </nav>
  <main>
    <section id="mapa" aria-label="Mapa de ocorrências com coordenadas"></section>
    <section>
      <ol id="lista" class="lista" aria-live="polite"></ol>
      <p id="vazio" class="vazio" hidden>Nenhum item com estes filtros.</p>
    </section>
  </main>
  <footer>
    <p>Fontes: <strong>OTT360</strong> (alertas validados pela comunidade) e
       <strong>Instituto Fogo Cruzado</strong> (violência armada, curadoria jornalística).
       Dados de terceiros, sem valor oficial — em emergência, afaste-se da área e ligue 190.</p>
    <p>Mapa © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> · Leaflet</p>
  </footer>`;

const mapa = L.map("mapa").setView([-22.9, -43.2], 10);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
  maxZoom: 18,
}).addTo(mapa);
const camada = L.layerGroup().addTo(mapa);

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

function renderizar(): void {
  const busca = (document.querySelector<HTMLInputElement>("#busca")!.value || "").trim().toLowerCase();
  const visiveis = itens.filter((i) =>
    (filtroFonte === "todos" || i.fonte === filtroFonte) &&
    (!busca || [i.tipo, i.bairro, i.cidade, i.mais_info, i.endereco].filter(Boolean).join(" ").toLowerCase().includes(busca)));

  document.querySelector<HTMLElement>("#vazio")!.hidden = visiveis.length > 0;
  document.querySelector<HTMLElement>("#lista")!.innerHTML = visiveis.map((i) => `
    <li class="item${i.lat != null ? " com-geo" : ""}" data-lat="${i.lat ?? ""}" data-lng="${i.lng ?? ""}">
      <div class="meta">
        <span class="badge ${i.fonte === "FogoCruzado" ? "fogo" : "ott"}">${i.fonte === "FogoCruzado" ? "Fogo Cruzado" : "OTT"}</span>
        <span class="tipo">${escapeHtml(i.tipo || "Não identificado")}</span>
        <span class="quando" title="${fmtData(i.data)}">${rel(i.data)}</span>
      </div>
      <div class="local">${escapeHtml([i.bairro, i.cidade, i.uf].filter(Boolean).join(" — "))}</div>
      ${i.mais_info ? `<div class="detalhe">${escapeHtml(i.mais_info).slice(0, 300)}</div>` : ""}
      ${i.endereco ? `<div class="detalhe">${escapeHtml(i.endereco)}</div>` : ""}
    </li>`).join("");

  document.querySelectorAll<HTMLElement>(".item.com-geo").forEach((el) => {
    el.addEventListener("click", () => {
      mapa.setView([parseFloat(el.dataset.lat || "0"), parseFloat(el.dataset.lng || "0")], 14);
    });
  });
}

async function carregar(): Promise<void> {
  const v = `?v=${Date.now()}`;
  const [resumo, ott, fogo] = await Promise.all([
    fetch(`${base}data/resumo.json${v}`).then((r) => r.json()) as Promise<Resumo>,
    fetch(`${base}data/alertas_ott.json${v}`).then((r) => r.json()).catch(() => ({ gerado_em: "", fonte: "", alertas: [] }) as ArquivoAlertas),
    fetch(`${base}data/ocorrencias_fogo.json${v}`).then((r) => r.json()).catch(() => ({ gerado_em: "", fonte: "", ocorrencias: [] }) as ArquivoOcorrencias),
  ]);
  itens = [...ott.alertas, ...fogo.ocorrencias]
    .sort((a, b) => String(b.data || "").localeCompare(String(a.data || "")));

  document.querySelector<HTMLElement>("#atualizado")!.textContent =
    "dados de " + new Date(resumo.gerado_em).toLocaleString("pt-BR") + " (atualiza sozinho)";
  const stats: Array<[string, number | null]> = [
    ["OTT na semana (RJ)", resumo.ott_semana],
    ["OTT no mês", resumo.ott_mes],
    ["OTT no ano", resumo.ott_ano],
    ["OTT armazenados", resumo.ott_alertas_armazenados],
    [`Fogo Cruzado (${resumo.fogo_periodo_dias}d)`, resumo.fogo_ocorrencias],
  ];
  document.querySelector<HTMLElement>("#stats")!.innerHTML = stats
    .map(([k, val]) => `<span class="chip">${k}: <strong>${val ?? "—"}</strong></span>`).join("");

  camada.clearLayers();
  for (const o of fogo.ocorrencias) {
    if (o.lat == null || o.lng == null) continue;
    L.circleMarker([o.lat, o.lng], { radius: 6, color: "#b91c1c", fillColor: "#ef4444", fillOpacity: .8 })
      .bindPopup(`<strong>${escapeHtml(o.tipo || "")}</strong><br>${escapeHtml([o.bairro, o.cidade].filter(Boolean).join(" — "))}<br>${fmtData(o.data)}`)
      .addTo(camada);
  }
  renderizar();
}

document.querySelectorAll<HTMLButtonElement>(".filtros button").forEach((b) => {
  b.addEventListener("click", () => {
    document.querySelectorAll(".filtros button").forEach((x) => x.classList.remove("ativo"));
    b.classList.add("ativo");
    filtroFonte = b.dataset.fonte || "todos";
    renderizar();
  });
});
document.querySelector<HTMLInputElement>("#busca")!.addEventListener("input", renderizar);

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register(`${base}sw.js`).catch(() => {});
}

carregar().catch((e: unknown) => {
  document.querySelector<HTMLElement>("#atualizado")!.textContent =
    "erro ao carregar dados: " + (e instanceof Error ? e.message : String(e));
});
setInterval(() => { carregar().catch(() => {}); }, 60000);
