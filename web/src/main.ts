import "./style.css";
import type { Alerta, ArquivoAlertas, ArquivoOcorrencias, Resumo } from "./types";

// Leaflet vem do CDN (script classico no index.html); sem dependencia de runtime.
declare const L: any;

const app = document.querySelector<HTMLElement>("#app")!;
const base = import.meta.env.BASE_URL;
const ehMobile = () => window.matchMedia("(max-width: 760px)").matches;

const iconeBusca = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg>`;
const iconeLocate = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="7"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/><circle cx="12" cy="12" r="2.4" fill="currentColor" stroke="none"/></svg>`;
const iconeRecentrar = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>`;
const iconeChevron = `<svg class="chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="m5 9 7 7 7-7"/></svg>`;
const iconeCheck = `<svg class="check" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5"/></svg>`;
const iconeRelogio = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></svg>`;
const iconeCamadas = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" aria-hidden="true"><path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/></svg>`;
const iconeFunil = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" aria-hidden="true"><path d="M4 5h16l-6.2 7.2V19l-3.6 2v-8.8L4 5Z"/></svg>`;
const iconeLogo = `<svg width="19" height="19" viewBox="0 0 28 36" aria-hidden="true"><path d="M14 1C7.4 1 2 6.4 2 13c0 8.5 12 21 12 21s12-12.5 12-21C26 6.4 20.6 1 14 1z" fill="#ffffff"/><circle cx="14" cy="13" r="5" fill="#ea4335"/></svg>`;
const iconeSobe = `<svg class="chev-sobe" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="m5 15 7-7 7 7"/></svg>`;

function itemMenu(attr: string, valor: string, rotulo: string, ativo: boolean, contaId = ""): string {
  return `<button data-${attr}="${valor}" class="${ativo ? "ativo" : ""}" role="menuitemradio" aria-checked="${ativo}">${iconeCheck}<span>${rotulo}</span>${contaId ? `<span class="conta" id="${contaId}"></span>` : ""}</button>`;
}

app.innerHTML = `
  <section id="mapa" aria-label="Mapa de ocorrências"></section>
  <div class="vinheta" aria-hidden="true"></div>

  <div class="barra-busca">
    <label class="busca-pill">
      ${iconeBusca}
      <input id="busca" type="search" placeholder="Pesquisar nesta área" aria-label="Pesquisar">
    </label>
  </div>

  <nav class="barra-chips" aria-label="Filtros">
    <div class="seletor" id="sel-periodo">
      <button class="pill-select" id="chip-periodo" aria-haspopup="menu"><span class="chip-icone">${iconeRelogio}</span><span id="chip-periodo-rotulo">Hoje</span>${iconeChevron}</button>
      <div class="menu-select" id="menu-periodo" role="menu">
        ${itemMenu("periodo", "hoje", "Hoje", true)}
        ${itemMenu("periodo", "24h", "Últimas 24h", false)}
        ${itemMenu("periodo", "3d", "Últimos 3 dias", false)}
        ${itemMenu("periodo", "7d", "Últimos 7 dias", false)}
        ${itemMenu("periodo", "tudo", "Tudo", false)}
        ${itemMenu("periodo", "custom", "Período personalizado…", false)}
      </div>
    </div>
    <div class="seletor" id="sel-fonte">
      <button class="pill-select" id="chip-fonte" aria-haspopup="menu"><span class="chip-icone">${iconeCamadas}</span><span id="chip-fonte-rotulo">Fonte: tudo</span>${iconeChevron}</button>
      <div class="menu-select" id="menu-fonte" role="menu">
        ${itemMenu("fonte", "todos", "Tudo", true, "conta-todos")}
        ${itemMenu("fonte", "OTT360", "OTT (tempo real)", false, "conta-ott")}
        ${itemMenu("fonte", "FogoCruzado", "Fogo Cruzado", false, "conta-fogo")}
      </div>
    </div>
    <div class="seletor" id="sel-tipo">
      <button class="pill-select" id="chip-tipo" aria-haspopup="menu"><span class="chip-icone">${iconeFunil}</span><span id="chip-tipo-rotulo">Tipo: todos</span>${iconeChevron}</button>
      <div class="menu-select" id="menu-tipo" role="menu">
        ${itemMenu("tipo", "todos", "Todos os tipos", true)}
      </div>
    </div>
  </nav>

  <div class="periodo-custom" id="periodo-custom">
    <label>De <input type="date" id="data-de"></label>
    <label>Até <input type="date" id="data-ate"></label>
  </div>

  <aside class="painel${ehMobile() ? " recolhido" : ""}" id="painel" aria-label="Alertas recentes">
    <button class="alternar-painel" id="alternar-painel" aria-expanded="false" aria-label="Mostrar ou ocultar alertas">
      <i class="puxador"></i><span id="peek">carregando…</span>${iconeSobe}
    </button>
    <div class="painel-cab">
      <div class="titulo-linha">
        <div class="logo" aria-hidden="true">${iconeLogo}</div>
        <h1>Onde tem<br>tiroteio? RJ</h1>
        <span class="ao-vivo"><i></i>ao vivo</span>
      </div>
      <p id="atualizado" class="atualizado">carregando dados…</p>
    </div>
    <section id="stats" class="stats" aria-label="Resumo"></section>
    <ol id="lista" class="lista" aria-live="polite"><li class="item">Carregando alertas…</li></ol>
    <p id="vazio" class="vazio" hidden>Nenhum item com estes filtros.</p>
    <footer class="painel-rodape">
      Fontes: OTT360 (validação comunitária) e Instituto Fogo Cruzado (curadoria jornalística).
      Sem valor oficial — em emergência, afaste-se e ligue 190.
    </footer>
  </aside>

  <div class="controles">
    <div class="legenda" aria-hidden="true">
      <span><i class="ponto-fogo"></i>Fogo Cruzado (coordenadas precisas)</span>
      <span><i class="ponto-ott"></i>OTT (centro aproximado do bairro)</span>
    </div>
    <button class="fab btn-tema" id="btn-tema" title="Alternar entre mapa vivo (satélite) e claro">Claro</button>
    <button class="fab" id="btn-locate" title="Ir para minha localização" aria-label="Ir para minha localização">${iconeLocate}</button>
    <button class="fab" id="btn-recentrar" title="Enquadrar ocorrências visíveis" aria-label="Enquadrar ocorrências">${iconeRecentrar}</button>
    <div class="grupo-zoom">
      <button id="zoom-in" aria-label="Aproximar">+</button>
      <button id="zoom-out" aria-label="Afastar">−</button>
    </div>
  </div>`;

// ---------- mapa: padrao "vivo" (satelite + vidro escuro) x claro (canvas + vidro branco) ----------
document.body.classList.add("mapa-escuro");
let escuro = true;
const mapa = L.map("mapa", { zoomControl: false, attributionControl: true, maxZoom: 18 }).setView([-22.9, -43.2], 10);
mapa.attributionControl.setPrefix(false);
const baseViva = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {
  attribution: 'Imagery &copy; Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, GIS User Community',
  maxZoom: 18,
});
const baseClara = L.layerGroup([
  L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}", {
    attribution: 'Tiles &copy; Esri &mdash; Source: Esri, Maxar, Earthstar Geographics',
    maxZoom: 18,
  }),
  L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Reference/MapServer/tile/{z}/{y}/{x}", {
    maxZoom: 18,
  }),
]);
baseViva.addTo(mapa);
const camadaFogo = L.layerGroup().addTo(mapa);
const camadaOtt = L.layerGroup().addTo(mapa);

interface MarcadorInfo { item: Alerta; marcador: any; grupo: any }
const marcadoresFogo = new Map<string, MarcadorInfo>();
const marcadoresOtt = new Map<string, MarcadorInfo>();

function pinSvg(cor: string, aproximado: boolean): string {
  if (aproximado) {
    return `<svg width="26" height="34" viewBox="0 0 28 36"><path d="M14 1C7.4 1 2 6.4 2 13c0 8.5 12 21 12 21s12-12.5 12-21C26 6.4 20.6 1 14 1z" fill="#ffffff" stroke="${cor}" stroke-width="2.4"/><circle cx="14" cy="13" r="4.6" fill="${cor}"/></svg>`;
  }
  return `<svg width="28" height="36" viewBox="0 0 28 36"><path d="M14 1C7.4 1 2 6.4 2 13c0 8.5 12 21 12 21s12-12.5 12-21C26 6.4 20.6 1 14 1z" fill="${cor}" stroke="#ffffff" stroke-width="1.4"/><circle cx="14" cy="13" r="5.2" fill="#ffffff"/></svg>`;
}

function criarPin(item: Alerta, aproximado: boolean): any {
  const cor = aproximado ? "#e37400" : "#ea4335";
  const icone = L.divIcon({ className: "pin", html: pinSvg(cor, aproximado), iconSize: [28, 36], iconAnchor: [14, 34], popupAnchor: [0, -32], tooltipAnchor: [0, -30] });
  const local = escapeHtml([item.bairro, item.cidade, item.uf].filter(Boolean).join(" — "));
  const badge = `<span class="badge ${aproximado ? "ott" : "fogo"}">${aproximado ? "OTT" : "Fogo Cruzado"}</span>`;
  return L.marker([item.lat!, item.lng!], { icon: icone, title: `${item.tipo || ""} — ${item.bairro || ""}` })
    .bindTooltip(`<strong>${escapeHtml(item.tipo || "")}</strong><br>${local}${aproximado ? "<br>centro aproximado" : ""}`, { direction: "top", offset: [0, -8] })
    .bindPopup(`<div class="pop-tipo">${escapeHtml(item.tipo || "Não identificado")} ${badge}</div><div class="pop-local">${local}${aproximado ? " · centro aproximado" : ""}</div><div class="pop-quando">${rel(item.data)} · ${fmtData(item.data)}</div>${item.endereco ? `<div class="pop-detalhe">${escapeHtml(item.endereco)}</div>` : ""}${item.mais_info ? `<div class="pop-detalhe">${escapeHtml(item.mais_info).slice(0, 220)}</div>` : ""}`);
}

// ---------- estado e helpers ----------
let itens: Alerta[] = [];
let filtroFonte = "todos";
let filtroTipo = "todos";
type Periodo = "hoje" | "24h" | "3d" | "7d" | "tudo" | "custom";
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
  return (filtroFonte === "todos" || i.fonte === filtroFonte) &&
    (filtroTipo === "todos" || (i.tipo || "Não identificado") === filtroTipo) &&
    dentroDoPeriodo(i.data) &&
    (!busca || [i.tipo, i.bairro, i.cidade, i.mais_info, i.endereco].filter(Boolean).join(" ").toLowerCase().includes(busca));
}

function aplicarVisibilidadeMarcadores(): void {
  for (const { item, marcador, grupo } of [...marcadoresFogo.values(), ...marcadoresOtt.values()]) {
    const visivel = passaFiltros(item, "");
    const tem = grupo.hasLayer(marcador);
    if (visivel && !tem) marcador.addTo(grupo);
    if (!visivel && tem) grupo.removeLayer(marcador);
  }
}

function enquadrar(): void {
  const pontos: any[] = [];
  for (const { item, marcador } of [...marcadoresFogo.values(), ...marcadoresOtt.values()]) {
    if (passaFiltros(item, "")) pontos.push(marcador.getLatLng());
  }
  if (!pontos.length) return;
  const limites = L.latLngBounds(pontos).pad(0.04);
  mapa.fitBounds(limites, {
    animate: false,
    paddingTopLeft: ehMobile() ? [24, 24] : [404, 24],
    paddingBottomRight: [24, 96],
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
  const rotulo = periodo === "hoje" ? "alertas hoje" : periodo === "tudo" ? "alertas no total" : "alertas no período";
  document.querySelector<HTMLElement>("#peek")!.textContent = `${noPeriodo.length} ${rotulo} — toque para ver`;
}

function renderizar(): void {
  aplicarVisibilidadeMarcadores();
  atualizarContadores();
  const busca = (document.querySelector<HTMLInputElement>("#busca")!.value || "").trim().toLowerCase();
  const visiveis = itens.filter((i) => passaFiltros(i, busca));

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
      const info = marcadoresFogo.get(el.dataset.chave || "") ?? marcadoresOtt.get(el.dataset.chave || "");
      if (info) setTimeout(() => info.marcador.openPopup(), 450);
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
  const stat = (valor: number | null | undefined, rotulo: string) =>
    `<div class="stat"><strong>${valor ?? "—"}</strong><span>${rotulo}</span></div>`;
  document.querySelector<HTMLElement>("#stats")!.innerHTML =
    stat(resumo.ott_semana, "OTT semana") + stat(resumo.ott_mes, "OTT mês") +
    stat(resumo.ott_ano, "OTT ano") + stat(resumo.fogo_ocorrencias, `Fogo ${resumo.fogo_periodo_dias}d`);

  camadaFogo.clearLayers();
  camadaOtt.clearLayers();
  marcadoresFogo.clear();
  marcadoresOtt.clear();
  for (const o of fogo.ocorrencias) {
    if (o.lat == null || o.lng == null) continue;
    marcadoresFogo.set(chaveItem(o), { item: o, marcador: criarPin(o, false), grupo: camadaFogo });
  }
  for (const o of ott.alertas) {
    if (o.lat == null || o.lng == null) continue;
    marcadoresOtt.set(chaveItem(o), { item: o, marcador: criarPin(o, true), grupo: camadaOtt });
  }
  montarMenuTipos();
  aplicarVisibilidadeMarcadores();
  if (enquadrarInicio) enquadrar();
  renderizar();
}

// ---------- menus select (balões) ----------
function fecharMenus(exceto?: HTMLElement): void {
  document.querySelectorAll<HTMLElement>(".seletor.aberto").forEach((s) => {
    if (s !== exceto) s.classList.remove("aberto");
  });
}
function alternarMenu(seletor: HTMLElement): void {
  const abrir = !seletor.classList.contains("aberto");
  fecharMenus();
  seletor.classList.toggle("aberto", abrir);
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
  hoje: "Hoje", "24h": "Últimas 24h", "3d": "3 dias", "7d": "7 dias", tudo: "Tudo",
};
function rotuloPeriodo(): string {
  if (periodo !== "custom") return ROTULOS_PERIODO[periodo] || periodo;
  const fmt = (iso: string) => { const [y, m, d] = iso.split("-"); return `${d}/${m}`; };
  return customDe && customAte ? `${fmt(customDe)} → ${fmt(customAte)}` : "Período";
}
function atualizarRotulosChips(): void {
  document.querySelector<HTMLElement>("#chip-periodo-rotulo")!.textContent = rotuloPeriodo();
  const rotuloFonte = filtroFonte === "todos" ? "tudo" : filtroFonte === "OTT360" ? "OTT" : "Fogo Cruzado";
  document.querySelector<HTMLElement>("#chip-fonte-rotulo")!.textContent = `Fonte: ${rotuloFonte}`;
  document.querySelector<HTMLElement>("#chip-tipo-rotulo")!.textContent =
    filtroTipo === "todos" ? "Tipo: todos" : `Tipo: ${filtroTipo}`;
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
}
document.querySelector<HTMLButtonElement>("#alternar-painel")!.addEventListener("click", () => alternarPainel());
if (ehMobile()) alternarPainel(true);

document.querySelector<HTMLInputElement>("#busca")!.addEventListener("input", renderizar);

document.querySelector<HTMLButtonElement>("#zoom-in")!.addEventListener("click", () => mapa.zoomIn());
document.querySelector<HTMLButtonElement>("#zoom-out")!.addEventListener("click", () => mapa.zoomOut());
document.querySelector<HTMLButtonElement>("#btn-recentrar")!.addEventListener("click", enquadrar);
document.querySelector<HTMLButtonElement>("#btn-tema")!.addEventListener("click", (e) => {
  escuro = !escuro;
  document.body.classList.toggle("mapa-escuro", escuro);
  if (escuro) { mapa.removeLayer(baseClara); baseViva.addTo(mapa); }
  else { mapa.removeLayer(baseViva); baseClara.addTo(mapa); }
  (e.currentTarget as HTMLButtonElement).textContent = escuro ? "Claro" : "Vivo";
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

atualizarRotulosChips();
carregar(true).catch((e: unknown) => {
  document.querySelector<HTMLElement>("#atualizado")!.textContent =
    "erro ao carregar dados: " + (e instanceof Error ? e.message : String(e));
});
setInterval(() => { carregar().catch(() => {}); }, 60000);
