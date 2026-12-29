import "./style.css";
import type { Alerta, ArquivoAlertas, ArquivoItem, ArquivoMensal, ArquivoOcorrencias, ArquivoUtilidade, IspDados, Resumo } from "./types";

// Leaflet vem do CDN (script classico no index.html); sem dependencia de runtime.
declare const L: any;

const app = document.querySelector<HTMLElement>("#app")!;
const base = import.meta.env.BASE_URL;
const ehMobile = () => window.matchMedia("(max-width: 860px)").matches;

const iconeBusca = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg>`;
const iconeX = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>`;
const iconeLocate = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="7"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="2.4" fill="currentColor" stroke="none"/></svg>`;
const iconeRecentrar = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>`;
const iconeChevron = `<svg class="chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="m5 9 7 7 7-7"/></svg>`;
const iconeCheck = `<svg class="check" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5"/></svg>`;
const iconeRelogio = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></svg>`;
const iconeCamadas = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" aria-hidden="true"><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/></svg>`;
const iconeFunil = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" aria-hidden="true"><path d="M4 5h16l-6.2 7.2V19l-3.6 2v-8.8L4 5Z"/></svg>`;
const iconeSobe = `<svg class="chev-sobe" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="m5 15 7-7 7 7"/></svg>`;
const iconeLista = `<svg class="icone-lista" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" aria-hidden="true"><path d="M8.5 6h12M8.5 12h12M8.5 18h12"/><circle cx="4" cy="6" r="1.3" fill="currentColor" stroke="none"/><circle cx="4" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="4" cy="18" r="1.3" fill="currentColor" stroke="none"/></svg>`;
const iconeSol = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2.5 12h2M19.5 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>`;
const iconeLua = `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5Z"/></svg>`;
const iconeWhatsapp = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.5 8.5 0 0 1-12.4 7.5L3 21l2-5.4A8.5 8.5 0 1 1 21 11.5Z"/><path d="M8.8 8.2c.5 2.3 4.7 6.5 7 7l1.8-1.8 2.6 1.3c-.3 1.2-1.3 1.9-2.5 1.7-3-.5-7.4-4.9-7.9-7.9-.2-1.2.5-2.2 1.7-2.5l1.3 2.6-1.8 1.8"/></svg>`;
const iconeLink = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 14a5 5 0 0 0 7.1 0l2.8-2.8a5 5 0 0 0-7.1-7.1L11.5 5.4"/><path d="M14 10a5 5 0 0 0-7.1 0L4.1 12.8a5 5 0 0 0 7.1 7.1l1.3-1.3"/></svg>`;

function itemMenu(attr: string, valor: string, rotulo: string, ativo: boolean, contaId = ""): string {
  return `<button data-${attr}="${valor}" class="${ativo ? "ativo" : ""}" role="menuitemradio" aria-checked="${ativo}">${iconeCheck}<span>${rotulo}</span>${contaId ? `<span class="conta" id="${contaId}"></span>` : ""}</button>`;
}

app.innerHTML = `
  <section id="mapa" aria-label="Mapa de ocorrências"></section>

  <header class="map-toolbar" aria-label="Controles do mapa">
    <nav class="barra-chips" aria-label="Filtros">
    <div class="seletor" id="sel-periodo">
      <button class="pill-select" id="chip-periodo" aria-haspopup="menu" aria-expanded="false" aria-controls="menu-periodo"><span class="chip-icone">${iconeRelogio}</span><span id="chip-periodo-rotulo">Hoje</span>${iconeChevron}</button>
      <div class="menu-select" id="menu-periodo" role="menu">
        ${itemMenu("periodo", "hoje", "Hoje", true)}
        ${itemMenu("periodo", "1h", "Última hora", false)}
        ${itemMenu("periodo", "3h", "Últimas 3 horas", false)}
        ${itemMenu("periodo", "6h", "Últimas 6 horas", false)}
        ${itemMenu("periodo", "24h", "Últimas 24h", false)}
        ${itemMenu("periodo", "3d", "Últimos 3 dias", false)}
        ${itemMenu("periodo", "7d", "Últimos 7 dias", false)}
        ${itemMenu("periodo", "tudo", "Tudo", false)}
        ${itemMenu("periodo", "custom", "Período personalizado…", false)}
      </div>
    </div>
    <div class="seletor" id="sel-fonte">
      <button class="pill-select" id="chip-fonte" aria-haspopup="menu" aria-expanded="false" aria-controls="menu-fonte"><span class="chip-icone">${iconeCamadas}</span><span id="chip-fonte-rotulo">Fonte: tudo</span>${iconeChevron}</button>
      <div class="menu-select" id="menu-fonte" role="menu">
        ${itemMenu("fonte", "todos", "Tudo", true, "conta-todos")}
        ${itemMenu("fonte", "OTT360", "OTT (tempo real)", false, "conta-ott")}
        ${itemMenu("fonte", "FogoCruzado", "Fogo Cruzado", false, "conta-fogo")}
      </div>
    </div>
    <div class="seletor" id="sel-tipo">
      <button class="pill-select" id="chip-tipo" aria-haspopup="menu" aria-expanded="false" aria-controls="menu-tipo"><span class="chip-icone">${iconeFunil}</span><span id="chip-tipo-rotulo">Tipo: todos</span>${iconeChevron}</button>
      <div class="menu-select" id="menu-tipo" role="menu">
        ${itemMenu("tipo", "todos", "Todos os tipos", true)}
      </div>
    </div>
    <button class="pill-select chip-raio" id="chip-raio" hidden><span class="chip-icone">${iconeLocate}</span><span>5 km</span></button>
    </nav>
    <button class="alternar-painel" id="alternar-painel" aria-expanded="false" aria-label="Mostrar ou ocultar alertas">
      ${iconeLista}<span id="peek">carregando…</span>${iconeSobe}
    </button>
    <div class="acoes-topo">
      <button class="fab-icone" id="btn-tema" title="Mapa escuro" aria-label="Alternar tema do mapa">${iconeLua}</button>
      <button class="fab-icone botao-legenda" id="btn-legenda" title="Legenda dos símbolos" aria-label="Mostrar legenda" aria-expanded="false">?</button>
    </div>
  </header>
  <div class="legenda-pop" id="legenda" hidden aria-label="Legenda dos símbolos"></div>

  <div class="periodo-custom" id="periodo-custom">
    <label>De <input type="date" id="data-de"></label>
    <label>Até <input type="date" id="data-ate"></label>
  </div>

  <div class="busca-float">
    <label class="busca-pill">
      ${iconeBusca}
      <input id="busca" type="search" placeholder="Pesquisar bairro, tipo…" aria-label="Pesquisar">
      <button type="button" class="busca-localizar" id="busca-localizar" title="Usar minha localização" aria-label="Usar minha localização">${iconeLocate}</button>
      <button type="button" class="busca-limpar" id="busca-limpar" aria-label="Limpar busca">${iconeX}</button>
    </label>
  </div>

  <aside class="painel${ehMobile() ? " recolhido" : ""}" id="painel" aria-label="Alertas recentes">
    <h1 class="visually-hidden">Radar RJ — alertas recentes no Rio de Janeiro</h1>
    <div class="painel-corpo">
      <p id="atualizado" class="atualizado"><i></i>Sincronizando dados…</p>
      <ol id="lista" class="lista" aria-live="polite"><li class="item">Carregando alertas…</li></ol>
      <div id="vazio" class="vazio" hidden><span class="vazio-icon">${iconeBusca}</span><strong>Nenhuma ocorrência por aqui</strong><span>Ajuste os filtros ou o período para ver mais resultados.</span></div>
    </div>
  </aside>

  <div class="ficha-overlay" id="ficha-overlay" hidden>
    <section class="ficha-card" role="dialog" aria-modal="true" aria-labelledby="ficha-titulo">
      <button class="ficha-fechar" id="ficha-fechar" aria-label="Fechar ficha do bairro">${iconeX}</button>
      <div id="ficha-conteudo"></div>
    </section>
  </div>

  <div class="controles">
    <button class="fab" id="btn-locate" title="Ir para minha localização" aria-label="Ir para minha localização">${iconeLocate}</button>
    <button class="fab" id="btn-recentrar" title="Enquadrar ocorrências visíveis" aria-label="Enquadrar ocorrências">${iconeRecentrar}</button>
    <div class="grupo-zoom">
      <button id="zoom-in" aria-label="Aproximar">+</button>
      <button id="zoom-out" aria-label="Afastar">−</button>
    </div>
  </div>`;

// ---------- mapa desenhado LIMPO (Esri Light Gray: sem icones de pico/POI) ----------
// Sem escolha salva, segue o tema do sistema; depois, vale a escolha do usuário.
let escuro = false;
try {
  const salvo = localStorage.getItem("ott-tema");
  escuro = salvo === "escuro" || (salvo === null && window.matchMedia("(prefers-color-scheme: dark)").matches);
} catch { escuro = window.matchMedia("(prefers-color-scheme: dark)").matches; }
document.body.classList.toggle("mapa-escuro", escuro);
const mapa = L.map("mapa", { zoomControl: false, attributionControl: true, maxZoom: 18 }).setView([-22.9, -43.2], 10);
mapa.attributionControl.setPrefix(false);
L.layerGroup([
  L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}", {
    attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics',
    maxZoom: 18,
  }),
  L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}", {
    maxZoom: 18,
  }),
]).addTo(mapa);
const camadaFogo = L.layerGroup().addTo(mapa);
const camadaOtt = L.layerGroup().addTo(mapa);

// Barras do navegador (endereco/status) mudam a viewport depois do load no
// mobile; sem recalcular, os tiles param antes da borda da tela.
const ajustarMapa = (): void => { mapa.invalidateSize({ pan: false }); };
window.addEventListener("resize", ajustarMapa);
window.addEventListener("orientationchange", ajustarMapa);
window.visualViewport?.addEventListener("resize", ajustarMapa);
setTimeout(ajustarMapa, 350);
setTimeout(ajustarMapa, 1200);

interface MarcadorInfo { item: Alerta; marcador: any; grupo: any }
const marcadoresFogo = new Map<string, MarcadorInfo>();
const marcadoresOtt = new Map<string, MarcadorInfo>();
const marcadoresUtil = new Map<string, MarcadorInfo>();
let arquivoItens: ArquivoItem[] = [];
let ispDados: IspDados | null = null;
let ispBuscado = false;
let arquivoMeses = "";
let minhaLocalizacao: { lat: number; lng: number } | null = null;
let raio5km = false;
let marcadorUsuario: any = null;
let circuloUsuario: any = null;
let circuloRaio: any = null;
let camadaCalor: any = null;
let calorLigado = false;
let deepLinkAplicado = false;

// ---------- simbolo por tipo de ocorrencia ----------
// Cor + icone (traco branco) por categoria; anel tracejado = centro aproximado (OTT).
interface Categoria { rotulo: string; cor: string; traco: string }
const TRACO = {
  mira: `<circle cx="12" cy="12" r="6.5"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3"/>`,
  escudo: `<path d="M12 21s7-3.2 7-8.5V5.2L12 2.5 5 5.2v7.3C5 17.8 12 21 12 21Z"/><path d="m9 11.5 2.2 2.2L15.5 9"/>`,
  mascara: `<path d="M3.5 10.5C5.6 7.3 8.4 5.8 12 5.8s6.4 1.5 8.5 4.7c-.6 3-2.1 4.7-4 4.7-1.6 0-2.6-.6-4.5-.6s-2.9.6-4.5.6c-1.9 0-3.4-1.7-4-4.7Z"/><circle cx="8.6" cy="11.4" r=".6" fill="currentColor"/><circle cx="15.4" cy="11.4" r=".6" fill="currentColor"/>`,
  megafone: `<path d="m3.5 10.5 16.5-4.8v11.6L3.5 12.5"/><path d="M20 6.5a4 4 0 0 1 0 7"/><path d="M7 13.5v3.2a2.3 2.3 0 0 0 4.6.5"/>`,
  chama: `<path d="M12 21.5c3.9 0 6.5-2.6 6.5-6.1 0-2.8-1.8-5.1-3.3-6.9C14 7.1 13.3 5.4 13.2 2.7 10.5 4.7 8 7.6 8 10.8c-.9-.6-1.6-1.5-2.1-2.7C5.7 10 5.5 13.7 5.5 15.4c0 3.5 2.6 6.1 6.5 6.1Z"/>`,
  carro: `<path d="M4.5 16.5v2h2v-2M15.5 16.5v2h2v-2M6.5 18.5h9"/><path d="M3.5 16.5 5 10.3c.2-.9 1-1.5 1.9-1.5h.4l1.9-3h5.1c.6 0 1.2.3 1.5.8l2.3 3.6c.1.2.2.4.3.6l1.1 5.7"/><path d="M5.2 13.5h13.6"/>`,
  gota: `<path d="M12 21.5a6.8 6.8 0 0 0 6.8-6.8c0-1.9-.9-3.7-2.8-5.2C14.2 8 12.9 5.6 12 2.8c-.9 2.8-2.2 5.2-4 6.7-1.9 1.5-2.8 3.3-2.8 5.2A6.8 6.8 0 0 0 12 21.5Z"/>`,
  lua: `<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5Z"/>`,
  info: `<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="7.8" r=".7" fill="currentColor"/>`,
  ajuda: `<circle cx="12" cy="12" r="9"/><path d="M9.4 9.2A2.7 2.7 0 0 1 12 7.5c1.5 0 2.7 1.1 2.7 2.4 0 1.8-2.3 2.1-2.7 3.4"/><circle cx="12" cy="16.8" r=".7" fill="currentColor"/>`,
  chuva: `<path d="M7 15.5a4.3 4.3 0 1 1 .9-8.4A5.3 5.3 0 0 1 18.3 8.4 3.7 3.7 0 0 1 17.4 15.5H7Z"/><path d="M8.2 18.2l-.7 2M12.4 18.2l-.7 2M16.6 18.2l-.7 2"/>`,
};
function categoriaDoTipo(tipo: string | null): Categoria {
  const t = (tipo || "").toLowerCase();
  if (/meteorol|tempestade|onda de calor|chuva|vento|granizo|baixa umidade/.test(t)) return { rotulo: "Alerta meteorológico", cor: "#0284c7", traco: TRACO.chuva };
  if (/inc[eê]ndio/.test(t)) return { rotulo: "Incêndio", cor: "#e8590c", traco: TRACO.chama };
  if (/alagamento|enchente/.test(t)) return { rotulo: "Alagamento", cor: "#0288d1", traco: TRACO.gota };
  if (/manifesta/.test(t)) return { rotulo: "Manifestação", cor: "#00897b", traco: TRACO.megafone };
  if (/policial|policia|persegui/.test(t)) return { rotulo: "Ação policial", cor: "#1a73e8", traco: TRACO.escudo };
  if (/assalto|arrast|roubo|furto/.test(t)) return { rotulo: "Roubo / assalto", cor: "#795548", traco: TRACO.mascara };
  if (/toque de recolher/.test(t)) return { rotulo: "Toque de recolher", cor: "#546e7a", traco: TRACO.lua };
  if (/contram[aã]o|carros|tr[aâ]nsito|acidente/.test(t)) return { rotulo: "Trânsito", cor: "#616161", traco: TRACO.carro };
  if (/tiroteio|disparo|tiros|disputa|briga|homic/.test(t)) return { rotulo: "Tiroteio / disparos", cor: "#d93025", traco: TRACO.mira };
  if (/utilidade|comercial/.test(t)) return { rotulo: "Utilidade pública", cor: "#80868b", traco: TRACO.info };
  return { rotulo: "Não identificado", cor: "#80868b", traco: TRACO.ajuda };
}
function iconeCategoria(cat: Categoria, classe: string): string {
  return `<svg class="${classe}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${cat.traco}</svg>`;
}

function criarPin(item: Alerta, aproximado: boolean): any {
  const cat = categoriaDoTipo(item.tipo);
  const html = `<div class="marcador${aproximado ? " aprox" : ""}" style="--cor:${cat.cor}">${iconeCategoria(cat, "marc-icone")}</div>`;
  const icone = L.divIcon({ className: "pin", html, iconSize: [34, 34], iconAnchor: [17, 17], popupAnchor: [0, -18], tooltipAnchor: [0, -16] });
  const local = escapeHtml([item.bairro, item.cidade, item.uf].filter(Boolean).join(" — "));
  const url = urlAlerta(item);
  const acoes = (item.bairro ? `<button type="button" data-ficha="${escapeHtml(item.cidade || "")}|${escapeHtml(item.bairro)}">Ficha do bairro</button>` : "") +
    (url ? `<a href="https://wa.me/?text=${encodeURIComponent(textoCompartilhar(item, url))}" target="_blank" rel="noopener">WhatsApp</a>` : "");
  return L.marker([item.lat!, item.lng!], { icon: icone, title: `${item.tipo || ""} — ${item.bairro || ""}` })
    .bindTooltip(`<strong>${escapeHtml(item.tipo || "")}</strong><br>${local}${aproximado ? "<br>centro aproximado" : ""}`, { direction: "top", offset: [0, -8] })
    .bindPopup(`<div class="pop-tipo">${escapeHtml(item.tipo || "Não identificado")} ${badgeHtml(item)}</div><div class="pop-local">${local}${aproximado ? " · centro aproximado" : ""}</div><div class="pop-quando">${rel(item.data)} · ${fmtData(item.data)}</div>${item.endereco ? `<div class="pop-detalhe">${escapeHtml(item.endereco)}</div>` : ""}${item.mais_info ? `<div class="pop-detalhe">${escapeHtml(item.mais_info).slice(0, 220)}</div>` : ""}${acoes ? `<div class="pop-acoes">${acoes}</div>` : ""}`);
}

// ---------- estado e helpers ----------
let itens: Alerta[] = [];
let filtroFonte = "todos";
let filtroTipo = "todos";
type Periodo = "hoje" | "1h" | "3h" | "6h" | "24h" | "3d" | "7d" | "tudo" | "custom";
let periodo: Periodo = "hoje";
let customDe = "";
let customAte = "";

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

function dobrar(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
}

function badgeHtml(i: Alerta): string {
  if (i.fonte === "INMET") return `<span class="badge inmet">INMET</span>`;
  return i.fonte === "FogoCruzado" ? `<span class="badge fogo">Fogo Cruzado</span>` : `<span class="badge ott">OTT360</span>`;
}

function urlAlerta(i: Alerta): string | null {
  const idk = i.postid ?? i.id;
  if (idk == null || String(idk) === "") return null;
  return `${location.origin}${location.pathname}?alerta=${encodeURIComponent(String(idk))}&fonte=${encodeURIComponent(i.fonte)}`;
}

function textoCompartilhar(i: Alerta, url: string): string {
  const local = [i.bairro, i.cidade].filter(Boolean).join(", ");
  return `${i.tipo || "Ocorrência"}${local ? ` — ${local}` : ""} (${rel(i.data)}): ${url}`;
}

function distanciaAte(i: Alerta): number | null {
  if (!minhaLocalizacao || i.lat == null || i.lng == null) return null;
  const rad = Math.PI / 180;
  const dLat = (i.lat - minhaLocalizacao.lat) * rad;
  const dLng = (i.lng - minhaLocalizacao.lng) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(minhaLocalizacao.lat * rad) * Math.cos(i.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function textoDistancia(d: number): string {
  return d >= 1000 ? `a ${(d / 1000).toFixed(1).replace(".", ",")} km` : `a ${Math.round(d)} m`;
}

function raioDoTipo(tipo: string | null): number {
  const t = (tipo || "").toLowerCase();
  if (/opera|policial/.test(t)) return 1500;
  if (/meteorol|tempestade|onda de calor/.test(t)) return 2500;
  if (/tiroteio|disparo/.test(t)) return 1000;
  return 700;
}

function arquivo30d(): ArquivoItem[] {
  const limite = Date.now() - 30 * 864e5;
  return arquivoItens.filter((p) => p.ts != null && new Date(p.ts).getTime() >= limite);
}

function dentroDoPeriodo(iso: string | null): boolean {
  if (periodo === "tudo") return true;
  if (!iso) return false;
  const t = new Date(iso).getTime();
  const agora = Date.now();
  switch (periodo) {
    case "hoje": {
      const d = new Date(iso); const n = new Date();
      return d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate();
    }
    case "1h": return t >= agora - 36e5 && t <= agora + 300000;
    case "3h": return t >= agora - 3 * 36e5 && t <= agora + 300000;
    case "6h": return t >= agora - 6 * 36e5 && t <= agora + 300000;
    case "24h": return t >= agora - 864e5 && t <= agora + 300000;
    case "3d": return t >= agora - 3 * 864e5 && t <= agora + 300000;
    case "7d": return t >= agora - 7 * 864e5 && t <= agora + 300000;
    case "custom": {
      if (customDe && t < new Date(`${customDe}T00:00:00`).getTime()) return false;
      if (customAte && t > new Date(`${customAte}T23:59:59`).getTime()) return false;
      return true;
    }
  }
}

function passaFiltros(i: Alerta, busca: string): boolean {
  if (raio5km) {
    const d = distanciaAte(i);
    if (d == null || d > 5000) return false;
  }
  return (filtroFonte === "todos" || i.fonte === filtroFonte) &&
    (filtroTipo === "todos" || (i.tipo || "Não identificado") === filtroTipo) &&
    dentroDoPeriodo(i.data) &&
    (!busca || [i.tipo, i.bairro, i.cidade, i.mais_info, i.endereco].filter(Boolean).join(" ").toLowerCase().includes(busca));
}

function aplicarVisibilidadeMarcadores(): void {
  for (const { item, marcador, grupo } of [...marcadoresFogo.values(), ...marcadoresOtt.values(), ...marcadoresUtil.values()]) {
    const visivel = passaFiltros(item, "");
    const tem = grupo.hasLayer(marcador);
    if (visivel && !tem) marcador.addTo(grupo);
    if (!visivel && tem) grupo.removeLayer(marcador);
  }
}

function enquadrar(): void {
  mapa.invalidateSize({ pan: false });
  const pontos: any[] = [];
  for (const { item, marcador } of [...marcadoresFogo.values(), ...marcadoresOtt.values(), ...marcadoresUtil.values()]) {
    if (passaFiltros(item, "")) pontos.push(marcador.getLatLng());
  }
  if (!pontos.length) return;
  const limites = L.latLngBounds(pontos).pad(0.04);
  mapa.fitBounds(limites, {
    animate: false,
    paddingTopLeft: ehMobile() ? [16, 116] : [400, 84],
    paddingBottomRight: ehMobile() ? [16, 84] : [24, 90],
  });
  if (mapa.getZoom() < 11) mapa.setZoom(11, { animate: false });
}

function atualizarContadores(): void {
  const noPeriodo = itens.filter((i) => dentroDoPeriodo(i.data));
  const ott = noPeriodo.filter((i) => i.fonte === "OTT360").length;
  const fogo = noPeriodo.filter((i) => i.fonte === "FogoCruzado").length;
  const definir = (id: string, n: number) => {
    const el = document.querySelector<HTMLElement>(id);
    if (el) el.textContent = n ? `(${n})` : "";
  };
  definir("#conta-ott", ott);
  definir("#conta-fogo", fogo);
  definir("#conta-todos", noPeriodo.length);
  document.querySelectorAll<HTMLElement>("[data-tipo-count]").forEach((el) => {
    const t = el.dataset.tipoCount || "todos";
    const n = t === "todos" ? noPeriodo.length : noPeriodo.filter((i) => (i.tipo || "Não identificado") === t).length;
    el.textContent = n ? `(${n})` : "";
  });
  const qtd = noPeriodo.length;
  document.querySelector<HTMLElement>("#peek")!.textContent = `${qtd} ${qtd === 1 ? "alerta" : "alertas"}`;
}

function renderizar(): void {
  aplicarVisibilidadeMarcadores();
  atualizarContadores();
  const busca = (document.querySelector<HTMLInputElement>("#busca")!.value || "").trim().toLowerCase();
  const visiveis = itens.filter((i) => passaFiltros(i, busca));
  const ordenados = minhaLocalizacao
    ? [...visiveis].sort((a, b) => (distanciaAte(a) ?? Infinity) - (distanciaAte(b) ?? Infinity) || String(b.data || "").localeCompare(String(a.data || "")))
    : visiveis;

  document.querySelector<HTMLElement>("#vazio")!.hidden = visiveis.length > 0;
  document.querySelector<HTMLElement>("#lista")!.innerHTML = ordenados.map((i) => {
    const dist = distanciaAte(i);
    const url = urlAlerta(i);
    const localHtml = i.bairro && i.cidade
      ? `<button type="button" class="local-bairro" data-ficha="${escapeHtml(i.cidade)}|${escapeHtml(i.bairro)}" title="Ver ficha do bairro">${escapeHtml(i.bairro)}</button> · ${escapeHtml(i.cidade)}${i.uf ? ` · ${escapeHtml(i.uf)}` : ""}`
      : escapeHtml([i.bairro, i.cidade, i.uf].filter(Boolean).join(" · ") || "Local não informado");
    return `
    <li class="item${i.lat != null ? " com-geo" : ""}" tabindex="0" data-chave="${escapeHtml(chaveItem(i))}"
        data-lat="${i.lat ?? ""}" data-lng="${i.lng ?? ""}">
      <div class="item-head">
        <span class="cat" style="--cor:${categoriaDoTipo(i.tipo).cor}">${iconeCategoria(categoriaDoTipo(i.tipo), "cat-icone")}</span>
        <span class="tipo">${escapeHtml(i.tipo || "Não identificado")}</span>
        <span class="quando" title="${fmtData(i.data)}">${rel(i.data)}</span>
      </div>
      <div class="local"><i></i>${localHtml}</div>
      ${i.mais_info ? `<div class="detalhe">${escapeHtml(i.mais_info).slice(0, 120)}</div>` : ""}
      ${i.endereco ? `<div class="detalhe">${escapeHtml(i.endereco)}</div>` : ""}
      <div class="item-rodape">${badgeHtml(i)}${i.geo_aproximada ? `<span class="geo-aprox">Localização aproximada</span>` : ""}${dist != null ? `<span class="distancia">${textoDistancia(dist)}</span>` : ""}<span class="item-acoes">${url ? `<a class="acao-icone" href="https://wa.me/?text=${encodeURIComponent(textoCompartilhar(i, url))}" target="_blank" rel="noopener" title="Compartilhar no WhatsApp" aria-label="Compartilhar no WhatsApp">${iconeWhatsapp}</a><button type="button" class="acao-icone" data-copiar="${escapeHtml(url)}" title="Copiar link" aria-label="Copiar link do alerta">${iconeLink}</button>` : ""}</span></div>
    </li>`;
  }).join("");

  document.querySelectorAll<HTMLElement>(".item.com-geo").forEach((el) => {
    const abrir = (e?: Event) => {
      if (e && (e.target as HTMLElement).closest("[data-copiar],[data-ficha],a")) return;
      const item = itens.find((x) => chaveItem(x) === el.dataset.chave);
      if (item) selecionarItem(item);
    };
    el.addEventListener("click", abrir);
    el.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); abrir(); } });
  });
}

function selecionarItem(item: Alerta, rolarParaCard = false): void {
  document.querySelectorAll(".item.selecionado").forEach((x) => x.classList.remove("selecionado"));
  const el = document.querySelector<HTMLElement>(`.item[data-chave="${chaveItem(item)}"]`);
  el?.classList.add("selecionado");
  if (rolarParaCard) el?.scrollIntoView({ block: "center" });
  circuloRaio?.remove();
  circuloRaio = null;
  if (item.lat == null || item.lng == null) return;
  circuloRaio = L.circle([item.lat, item.lng], { radius: raioDoTipo(item.tipo), color: categoriaDoTipo(item.tipo).cor, weight: 1.5, fillOpacity: 0.06 }).addTo(mapa);
  mapa.flyTo([item.lat, item.lng], Math.max(mapa.getZoom(), 13));
  const info = marcadoresFogo.get(chaveItem(item)) ?? marcadoresOtt.get(chaveItem(item)) ?? marcadoresUtil.get(chaveItem(item));
  if (info) setTimeout(() => info.marcador.openPopup(), 450);
  if (ehMobile()) alternarPainel(true);
}

async function carregar(enquadrarInicio = false): Promise<void> {
  const v = `?v=${Date.now()}`;
  const buscarJson = async <T>(caminho: string): Promise<T | null> => {
    try {
      const r = await fetch(`${base}${caminho}${v}`);
      return r.ok ? (await r.json()) as T : null;
    } catch { return null; }
  };
  const mesChave = (desloc: number): string => {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() + desloc);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  };
  const utilP = buscarJson<ArquivoUtilidade>("data/utilidade.json");
  if (!ispBuscado) {
    ispBuscado = true;
    ispDados = await buscarJson<IspDados>("data/isp_bairros.json");
  }
  const chaveMeses = `${mesChave(0)}|${mesChave(-1)}`;
  if (arquivoMeses !== chaveMeses) {
    arquivoMeses = chaveMeses;
    const [a1, a2] = await Promise.all([
      buscarJson<ArquivoMensal>(`data/arquivo/${mesChave(0)}.json`),
      buscarJson<ArquivoMensal>(`data/arquivo/${mesChave(-1)}.json`),
    ]);
    arquivoItens = [...(a1?.itens ?? []), ...(a2?.itens ?? [])]
      .sort((x, y) => String(y.ts || "").localeCompare(String(x.ts || "")));
  }
  const util = await utilP;
  const [resumo, ott, fogo] = await Promise.all([
    fetch(`${base}data/resumo.json${v}`).then((r) => r.json()) as Promise<Resumo>,
    fetch(`${base}data/alertas_ott.json${v}`).then((r) => r.json()).catch(() => ({ gerado_em: "", fonte: "", alertas: [] }) as ArquivoAlertas),
    fetch(`${base}data/ocorrencias_fogo.json${v}`).then((r) => r.json()).catch(() => ({ gerado_em: "", fonte: "", ocorrencias: [] }) as ArquivoOcorrencias),
  ]);
  const itensUtil: Alerta[] = (util?.alertas ?? []).map((u) => ({
    fonte: "INMET",
    id: u.id,
    postid: null,
    tipo: "Alerta meteorológico",
    tipo_codigo: null,
    data: u.inicio,
    cidade: "Rio de Janeiro",
    bairro: u.municipios.length ? `${u.municipios[0]}${u.municipios.length > 1 ? ` e +${u.municipios.length - 1}` : ""}` : "Rio de Janeiro",
    uf: "RJ",
    endereco: null,
    lat: u.lat,
    lng: u.lng,
    evento: u.titulo,
    mais_info: [u.titulo, u.severidade ? `Severidade: ${u.severidade}` : "", u.detalhes].filter(Boolean).join(" — "),
    acao_policial: false,
    geo_aproximada: u.lat != null ? true : null,
  }));
  itens = [...ott.alertas, ...fogo.ocorrencias, ...itensUtil]
    .sort((a, b) => String(b.data || "").localeCompare(String(a.data || "")));

  const gerado = new Date(resumo.gerado_em);
  const dataTxt = gerado.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  const horaTxt = gerado.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  document.querySelector<HTMLElement>("#atualizado")!.innerHTML =
    `<i></i><span>Atualizado em ${dataTxt} às ${horaTxt}</span>`;

  camadaFogo.clearLayers();
  camadaOtt.clearLayers();
  marcadoresFogo.clear();
  marcadoresOtt.clear();
  marcadoresUtil.clear();
  for (const o of fogo.ocorrencias) {
    if (o.lat == null || o.lng == null) continue;
    marcadoresFogo.set(chaveItem(o), { item: o, marcador: criarPin(o, false), grupo: camadaFogo });
  }
  for (const o of ott.alertas) {
    if (o.lat == null || o.lng == null) continue;
    marcadoresOtt.set(chaveItem(o), { item: o, marcador: criarPin(o, true), grupo: camadaOtt });
  }
  for (const o of itensUtil) {
    if (o.lat == null || o.lng == null) continue;
    marcadoresUtil.set(chaveItem(o), { item: o, marcador: criarPin(o, true), grupo: camadaOtt });
  }
  montarMenuTipos();
  montarLegenda();
  aplicarVisibilidadeMarcadores();
  if (enquadrarInicio) enquadrar();
  renderizar();
  aplicarDeepLink();
}

// ---------- menus select (balões) ----------
function fecharMenus(exceto?: HTMLElement): void {
  document.querySelectorAll<HTMLElement>(".seletor.aberto").forEach((s) => {
    if (s !== exceto) {
      s.classList.remove("aberto");
      s.querySelector<HTMLButtonElement>(".pill-select")?.setAttribute("aria-expanded", "false");
    }
  });
}
function alternarMenu(seletor: HTMLElement): void {
  const abrir = !seletor.classList.contains("aberto");
  fecharMenus();
  seletor.classList.toggle("aberto", abrir);
  seletor.querySelector<HTMLButtonElement>(".pill-select")?.setAttribute("aria-expanded", String(abrir));
}
function marcarAtivo(menu: HTMLElement, attr: string, valor: string): void {
  menu.querySelectorAll<HTMLButtonElement>(`button[data-${attr}]`).forEach((b) => {
    const ativo = b.dataset[attr] === valor;
    b.classList.toggle("ativo", ativo);
    b.setAttribute("aria-checked", String(ativo));
  });
}
document.addEventListener("click", (e) => {
  if (!(e.target as HTMLElement).closest(".seletor")) fecharMenus();
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape") fecharMenus(); });

["periodo", "fonte", "tipo"].forEach((nome) => {
  const seletor = document.querySelector<HTMLElement>(`#sel-${nome}`)!;
  const botao = seletor.querySelector<HTMLButtonElement>(".pill-select")!;
  botao.addEventListener("click", () => alternarMenu(seletor));
});

const ROTULOS_PERIODO: Record<string, string> = {
  hoje: "Hoje", "1h": "Última hora", "3h": "3 horas", "6h": "6 horas",
  "24h": "Últimas 24h", "3d": "3 dias", "7d": "7 dias", tudo: "Tudo",
};
const ROTULOS_CURTOS: Record<string, string> = {
  hoje: "Hoje", "1h": "1 hora", "3h": "3 horas", "6h": "6 horas",
  "24h": "24 horas", "3d": "3 dias", "7d": "7 dias", tudo: "Tudo",
};
function rotuloPeriodo(): string {
  const fmt = (iso: string) => { const [y, m, d] = iso.split("-"); return `${d}/${m}`; };
  if (periodo !== "custom") return (ehMobile() ? ROTULOS_CURTOS[periodo] : ROTULOS_PERIODO[periodo]) || periodo;
  if (!customDe || !customAte) return "Período";
  return ehMobile() && customDe === customAte ? fmt(customDe) : `${fmt(customDe)} → ${fmt(customAte)}`;
}
function atualizarRotulosChips(): void {
  document.querySelector<HTMLElement>("#chip-periodo-rotulo")!.textContent = rotuloPeriodo();
  const rotuloFonte = filtroFonte === "todos" ? "tudo" : filtroFonte === "OTT360" ? "OTT" : "Fogo Cruzado";
  const movel = ehMobile();
  document.querySelector<HTMLElement>("#chip-fonte-rotulo")!.textContent = movel
    ? (filtroFonte === "todos" ? "Fonte" : filtroFonte === "OTT360" ? "OTT" : "Fogo")
    : `Fonte: ${rotuloFonte}`;
  document.querySelector<HTMLElement>("#chip-tipo-rotulo")!.textContent =
    filtroTipo === "todos" ? (movel ? "Tipo" : "Tipo: todos") : movel ? filtroTipo : `Tipo: ${filtroTipo}`;
  document.querySelector("#chip-periodo")?.classList.toggle("chip-ativa", periodo !== "hoje");
  document.querySelector("#chip-fonte")?.classList.toggle("chip-ativa", filtroFonte !== "todos");
  document.querySelector("#chip-tipo")?.classList.toggle("chip-ativa", filtroTipo !== "todos");
}

document.querySelectorAll<HTMLButtonElement>("#menu-periodo button").forEach((b) => {
  b.addEventListener("click", () => {
    periodo = (b.dataset.periodo || "hoje") as Periodo;
    marcarAtivo(document.querySelector<HTMLElement>("#menu-periodo")!, "periodo", periodo);
    document.querySelector<HTMLElement>("#periodo-custom")!.classList.toggle("visivel", periodo === "custom");
    atualizarRotulosChips();
    fecharMenus();
    renderizar();
    enquadrar();
  });
});
document.querySelectorAll<HTMLButtonElement>("#menu-fonte button").forEach((b) => {
  b.addEventListener("click", () => {
    filtroFonte = b.dataset.fonte || "todos";
    marcarAtivo(document.querySelector<HTMLElement>("#menu-fonte")!, "fonte", filtroFonte);
    atualizarRotulosChips();
    fecharMenus();
    renderizar();
    enquadrar();
  });
});
{
  const hojeISO = new Date().toLocaleDateString("en-CA");
  customDe = hojeISO;
  customAte = hojeISO;
  const de = document.querySelector<HTMLInputElement>("#data-de")!;
  const ate = document.querySelector<HTMLInputElement>("#data-ate")!;
  de.value = hojeISO;
  ate.value = hojeISO;
  const aoMudar = () => {
    customDe = de.value;
    customAte = ate.value;
    atualizarRotulosChips();
    renderizar();
    enquadrar();
  };
  de.addEventListener("change", aoMudar);
  ate.addEventListener("change", aoMudar);
}

function montarLegenda(): void {
  const contagem = new Map<string, { cat: Categoria; n: number }>();
  for (const i of itens) {
    const cat = categoriaDoTipo(i.tipo);
    const atual = contagem.get(cat.rotulo);
    if (atual) atual.n += 1;
    else contagem.set(cat.rotulo, { cat, n: 1 });
  }
  const ordenadas = [...contagem.values()].sort((a, b) => b.n - a.n);
  document.querySelector<HTMLElement>("#legenda")!.innerHTML =
    `<strong class="legenda-titulo">Tipos de ocorrência</strong>` + ordenadas.map(({ cat }) =>
      `<span><i class="leg-icone" style="--cor:${cat.cor}">${iconeCategoria(cat, "")}</i>${cat.rotulo}</span>`).join("") +
    `<span class="nota-aprox"><i class="anel-aprox"></i>Centro aproximado do bairro (OTT)</span>` +
    `<button type="button" class="btn-calor" id="btn-calor" aria-pressed="false">Mapa de calor · 30 dias</button>`;
}

function montarMenuTipos(): void {
  const contagem = new Map<string, number>();
  for (const i of itens) {
    const t = i.tipo || "Não identificado";
    contagem.set(t, (contagem.get(t) || 0) + 1);
  }
  const ordenados = [...contagem.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);
  const menu = document.querySelector<HTMLElement>("#menu-tipo")!;
  const botaoTipo = (valor: string, rotulo: string) =>
    `<button data-tipo="${escapeHtml(valor)}" class="${valor === filtroTipo ? "ativo" : ""}" role="menuitemradio" aria-checked="${valor === filtroTipo}">${iconeCheck}<span>${escapeHtml(rotulo)}</span><span class="conta" data-tipo-count="${escapeHtml(valor)}"></span></button>`;
  menu.innerHTML = [botaoTipo("todos", "Todos os tipos"), ...ordenados.map(([t]) => botaoTipo(t, t))].join("");
  menu.querySelectorAll<HTMLButtonElement>("button").forEach((b) => {
    b.addEventListener("click", () => {
      filtroTipo = b.dataset.tipo || "todos";
      marcarAtivo(menu, "tipo", filtroTipo);
      atualizarRotulosChips();
      fecharMenus();
      renderizar();
      enquadrar();
    });
  });
}

// ---------- painel mobile / controles ----------
function alternarPainel(recolher?: boolean): void {
  const painel = document.querySelector<HTMLElement>("#painel")!;
  const botao = document.querySelector<HTMLButtonElement>("#alternar-painel")!;
  const vaiRecolher = recolher ?? !painel.classList.contains("recolhido");
  painel.classList.toggle("recolhido", vaiRecolher);
  botao.setAttribute("aria-expanded", String(!vaiRecolher));
  atualizarContadores();
}
document.querySelector<HTMLButtonElement>("#alternar-painel")!.addEventListener("click", () => alternarPainel());
if (ehMobile()) alternarPainel(true);

const inputBusca = document.querySelector<HTMLInputElement>("#busca")!;
const pillBusca = inputBusca.closest<HTMLElement>(".busca-pill")!;
inputBusca.addEventListener("input", () => {
  pillBusca.classList.toggle("tem-texto", inputBusca.value !== "");
  renderizar();
});
document.querySelector<HTMLButtonElement>("#busca-limpar")!.addEventListener("click", () => {
  inputBusca.value = "";
  pillBusca.classList.remove("tem-texto");
  renderizar();
  inputBusca.focus();
});

document.querySelector<HTMLButtonElement>("#zoom-in")!.addEventListener("click", () => mapa.zoomIn());
document.querySelector<HTMLButtonElement>("#zoom-out")!.addEventListener("click", () => mapa.zoomOut());
document.querySelector<HTMLButtonElement>("#btn-recentrar")!.addEventListener("click", enquadrar);
{
  const btnTema = document.querySelector<HTMLButtonElement>("#btn-tema")!;
  const sincronizarTema = () => {
    btnTema.innerHTML = escuro ? iconeSol : iconeLua;
    btnTema.title = escuro ? "Mapa claro" : "Mapa escuro";
    document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
      ?.setAttribute("content", escuro ? "#141c27" : "#e9eef3");
  };
  sincronizarTema();
  btnTema.addEventListener("click", () => {
    escuro = !escuro;
    document.body.classList.toggle("mapa-escuro", escuro);
    try { localStorage.setItem("ott-tema", escuro ? "escuro" : "claro"); } catch { /* sem storage */ }
    sincronizarTema();
  });
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", (evento) => {
    let salvo: string | null = null;
    try { salvo = localStorage.getItem("ott-tema"); } catch { /* sem storage */ }
    if (salvo !== null) return;
    escuro = evento.matches;
    document.body.classList.toggle("mapa-escuro", escuro);
    sincronizarTema();
  });
  const btnLegenda = document.querySelector<HTMLButtonElement>("#btn-legenda")!;
  const legenda = document.querySelector<HTMLElement>("#legenda")!;
  btnLegenda.addEventListener("click", () => {
    const abrir = legenda.hidden;
    legenda.hidden = !abrir;
    btnLegenda.setAttribute("aria-expanded", String(abrir));
    btnLegenda.setAttribute("aria-label", abrir ? "Ocultar legenda" : "Mostrar legenda");
  });
  document.addEventListener("click", (e) => {
    const alvo = e.target as HTMLElement;
    if (!legenda.hidden && !alvo.closest("#legenda") && !alvo.closest("#btn-legenda")) {
      legenda.hidden = true;
      btnLegenda.setAttribute("aria-expanded", "false");
      btnLegenda.setAttribute("aria-label", "Mostrar legenda");
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !legenda.hidden) {
      legenda.hidden = true;
      btnLegenda.setAttribute("aria-expanded", "false");
      btnLegenda.setAttribute("aria-label", "Mostrar legenda");
    }
  });
}
document.querySelector<HTMLButtonElement>("#btn-locate")!.addEventListener("click", () => {
  if (minhaLocalizacao) mapa.flyTo([minhaLocalizacao.lat, minhaLocalizacao.lng], 14);
  else ativarLocalizacao();
});

// ---------- ficha do bairro, calor, compartilhar, geolocalização, deep link ----------
function aplicarDeepLink(): void {
  if (deepLinkAplicado) return;
  deepLinkAplicado = true;
  const params = new URLSearchParams(location.search);
  const bairroParam = params.get("bairro");
  if (bairroParam) {
    const [c, b] = bairroParam.split("|");
    if (b) { abrirFicha(c || null, b); return; }
  }
  const alerta = params.get("alerta");
  if (!alerta) return;
  const fonte = params.get("fonte");
  const item = itens.find((i) => String(chaveItem(i)) === alerta && (!fonte || i.fonte === fonte));
  if (!item) return;
  periodo = "tudo";
  filtroFonte = "todos";
  filtroTipo = "todos";
  marcarAtivo(document.querySelector<HTMLElement>("#menu-periodo")!, "periodo", "tudo");
  marcarAtivo(document.querySelector<HTMLElement>("#menu-fonte")!, "fonte", "todos");
  marcarAtivo(document.querySelector<HTMLElement>("#menu-tipo")!, "tipo", "todos");
  document.querySelector<HTMLElement>("#periodo-custom")!.classList.remove("visivel");
  atualizarRotulosChips();
  renderizar();
  if (ehMobile()) alternarPainel(false);
  selecionarItem(item, true);
  history.replaceState({}, "", location.pathname);
}

function alternarCalor(): void {
  calorLigado = !calorLigado;
  document.querySelector<HTMLButtonElement>("#btn-calor")?.setAttribute("aria-pressed", String(calorLigado));
  if (calorLigado) {
    if (!camadaCalor && (L as any).heatLayer) {
      const pts = arquivo30d().filter((p) => p.lat != null && p.lng != null).map((p) => [p.lat, p.lng, p.aprox ? 0.35 : 0.8]);
      camadaCalor = (L as any).heatLayer(pts, { radius: 26, blur: 18, maxZoom: 12, minOpacity: 0.3 });
    }
    camadaCalor?.addTo(mapa);
  } else {
    camadaCalor?.removeFrom(mapa);
  }
}

async function copiarTexto(texto: string, botao?: HTMLElement): Promise<void> {
  try {
    await navigator.clipboard.writeText(texto);
  } catch {
    window.prompt("Copiar link:", texto);
    return;
  }
  if (botao) {
    const orig = botao.innerHTML;
    botao.innerHTML = iconeCheck;
    setTimeout(() => { botao.innerHTML = orig; }, 1200);
  }
}

function fecharFicha(): void {
  document.querySelector<HTMLElement>("#ficha-overlay")!.hidden = true;
}

function abrirFicha(cidade: string | null, bairro: string | null): void {
  if (!bairro) return;
  const mun = cidade || "";
  const chave = `${dobrar(mun)}|${dobrar(bairro)}`;
  const pontos = arquivo30d().filter((p) => `${dobrar(p.cidade || "")}|${dobrar(p.bairro || "")}` === chave);
  const comGeo = pontos.filter((p) => p.lat != null && p.lng != null);
  const ultimo = pontos[0];
  const contagem = new Map<string, number>();
  for (const p of pontos) contagem.set(p.tipo || "Não identificado", (contagem.get(p.tipo || "Não identificado") || 0) + 1);
  const tipos = [...contagem.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const isp = ispDados?.bairros?.[chave];
  const ispHtml = isp && ispDados ? `<div class="ficha-sec"><h3>Dados oficiais · ISP-RJ</h3><div class="isp-lista">${ispDados.indicadores.map((ind, ix) => {
    const vals = isp.meses.map((m) => m.valores[ix] ?? 0);
    const atual = vals[vals.length - 1] ?? 0;
    const media = vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : 0;
    const variacao = media > 0 ? Math.round((atual / media - 1) * 100) : 0;
    const max = Math.max(...vals, 1);
    return `<div class="isp-linha"><span class="isp-nome">${ind.nome}</span><strong>${atual}</strong><span class="isp-var">${media > 0 ? `${variacao > 0 ? "+" : ""}${variacao}% vs média` : "—"}</span><div class="isp-bars">${vals.map((vv) => `<i style="height:${Math.max(10, Math.round((vv / max) * 100))}%"></i>`).join("")}</div></div>`;
  }).join("")}</div><p class="ficha-nota">Registros mensais por delegacia da área · ref. ${ispDados.referencia}</p></div>` : "";
  const urlBairro = `${location.origin}${location.pathname}?bairro=${encodeURIComponent(`${mun}|${bairro}`)}`;
  document.querySelector<HTMLElement>("#ficha-conteudo")!.innerHTML = `
    <h2 id="ficha-titulo">${escapeHtml(bairro)}</h2>
    <p class="ficha-sub">${escapeHtml([mun, "RJ"].filter(Boolean).join(" · "))}</p>
    <div class="ficha-sec"><h3>Últimos 30 dias</h3>
      ${pontos.length ? `<p class="ficha-total">${pontos.length} ${pontos.length === 1 ? "ocorrência registrada" : "ocorrências registradas"}</p>${tipos.map(([t, n]) => `<div class="ficha-tipo"><span>${escapeHtml(t)}</span><strong>${n}</strong></div>`).join("")}${ultimo ? `<p class="ficha-ultimo">Mais recente: ${escapeHtml(ultimo.tipo || "")} · ${rel(ultimo.ts)}</p>` : ""}` : `<p class="ficha-nota">Sem ocorrências registradas nos últimos 30 dias.</p>`}
    </div>
    ${ispHtml}
    <div class="ficha-acoes">
      <button type="button" data-copiar="${escapeHtml(urlBairro)}">Copiar link do bairro</button>
      <button type="button" id="ficha-ver-alertas">Ver alertas</button>
    </div>`;
  document.querySelector<HTMLElement>("#ficha-overlay")!.hidden = false;
  document.querySelector<HTMLButtonElement>("#ficha-ver-alertas")!.addEventListener("click", () => {
    fecharFicha();
    inputBusca.value = bairro;
    pillBusca.classList.add("tem-texto");
    renderizar();
    if (ehMobile()) alternarPainel(false);
  });
  if (comGeo.length) {
    const lat = comGeo.reduce((s, p) => s + (p.lat as number), 0) / comGeo.length;
    const lng = comGeo.reduce((s, p) => s + (p.lng as number), 0) / comGeo.length;
    mapa.flyTo([lat, lng], Math.max(mapa.getZoom(), 12));
  }
}

const btnLocalizar = document.querySelector<HTMLButtonElement>("#busca-localizar")!;
const chipRaio = document.querySelector<HTMLButtonElement>("#chip-raio")!;

function desligarLocalizacao(): void {
  minhaLocalizacao = null;
  raio5km = false;
  marcadorUsuario?.remove();
  circuloUsuario?.remove();
  marcadorUsuario = null;
  circuloUsuario = null;
  chipRaio.hidden = true;
  chipRaio.classList.remove("chip-ativa");
  btnLocalizar.classList.remove("ativa");
  btnLocalizar.title = "Usar minha localização";
  renderizar();
}

function ativarLocalizacao(): void {
  if (!navigator.geolocation) {
    btnLocalizar.title = "Geolocalização não suportada neste navegador";
    return;
  }
  navigator.geolocation.getCurrentPosition((pos) => {
    minhaLocalizacao = { lat: pos.coords.latitude, lng: pos.coords.longitude };
    marcadorUsuario?.remove();
    circuloUsuario?.remove();
    circuloUsuario = L.circle([minhaLocalizacao.lat, minhaLocalizacao.lng], { radius: Math.min(pos.coords.accuracy || 0, 1000), color: "#1a73e8", weight: 1, fillOpacity: 0.05 }).addTo(mapa);
    marcadorUsuario = L.circleMarker([minhaLocalizacao.lat, minhaLocalizacao.lng], { radius: 8, color: "#ffffff", weight: 2.5, fillColor: "#1a73e8", fillOpacity: 1 }).addTo(mapa);
    chipRaio.hidden = false;
    btnLocalizar.classList.add("ativa");
    btnLocalizar.title = "Minha localização ativa — clique para desligar";
    mapa.flyTo([minhaLocalizacao.lat, minhaLocalizacao.lng], 12);
    renderizar();
  }, () => {
    btnLocalizar.title = "Não foi possível obter sua localização";
  }, { enableHighAccuracy: true, timeout: 10000 });
}

btnLocalizar.addEventListener("click", () => {
  if (minhaLocalizacao) desligarLocalizacao();
  else ativarLocalizacao();
});

chipRaio.addEventListener("click", (e) => {
  raio5km = !raio5km;
  (e.currentTarget as HTMLElement).classList.toggle("chip-ativa", raio5km);
  renderizar();
  enquadrar();
});

document.addEventListener("click", (e) => {
  const t = e.target as HTMLElement;
  const fb = t.closest<HTMLElement>("[data-ficha]");
  if (fb) {
    const [c, b] = (fb.dataset.ficha || "").split("|");
    abrirFicha(c || null, b || null);
    return;
  }
  const cp = t.closest<HTMLElement>("[data-copiar]");
  if (cp) {
    void copiarTexto(cp.dataset.copiar || "", cp);
    return;
  }
  if (t.closest("#btn-calor")) alternarCalor();
});

document.querySelector<HTMLButtonElement>("#ficha-fechar")!.addEventListener("click", fecharFicha);
document.querySelector<HTMLElement>("#ficha-overlay")!.addEventListener("click", (e) => {
  if (e.target === e.currentTarget) fecharFicha();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !document.querySelector<HTMLElement>("#ficha-overlay")!.hidden) fecharFicha();
});

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register(`${base}sw.js`).catch(() => {});
}

atualizarRotulosChips();
carregar(true).catch((e: unknown) => {
  const atualizado = document.querySelector<HTMLElement>("#atualizado")!;
  atualizado.classList.add("erro");
  atualizado.textContent = "Não foi possível sincronizar os dados";
});
setInterval(() => { carregar().catch(() => {}); }, 60000);
