# OTT — aquisição de dados (fase 1)

Verificação de como obter dados de tiroteio/violência no Rio para uma futura versão do app.
Esta fase é **somente obtenção de dados** — nenhum app foi construído ainda.

## Resultado: dá para obter? Sim, por 2 caminhos

| Fonte | Endpoint | Auth | Dados | Status |
|---|---|---|---|---|
| OTT360 panorama | `https://ondetemtiroteio.com.br/` (HTML SSR) | nenhuma |alertas validados 24h por UF (BR + RJ) | ✅ funcionando |
| OTT360 alertas | `https://ondetemtiroteio.com/website/ott/report-data.php?action=alerts&state=RJ` | cookie Turnstile (validado no navegador) | lista 24h: tipo, bairro, cidade, UF, hora — **sem lat/lng** | ⚠️ exige sessão de navegador |
| Fogo Cruzado (alternativa) | `https://api-service.fogocruzado.org.br/api/v2/occurrences` | header `x-api-secret` (chave pública do site oficial) | ocorrências RJ com **lat/lng**, data, cidade, bairro, tipo, ação policial | ✅ funcionando |

### 1) OTT360 — Onde Tem Tiroteio (`com.ondetemtiroteio.app`)

- Site principal: `https://ondetemtiroteio.com/` — carrega alertas via
  `report-data.php?action=alerts` e relatórios via `action=reports&state=RJ&v=2`
  (código-fonte público em `/website/ott/app.js`).
- **Bloqueio anti-bot:** sem sessão verificada, a API retorna
  `403 {"error":"verification_required"}` + header `X-OTT-Verify: required`.
  O site valida o visitante com Cloudflare Turnstile (`visitor.php`):
  `GET visitor.php` → `{"verified":false}` → resolve o desafio → `POST visitor.php {token}`
  → cookie com `expiresIn`. Chrome headless **não** passa (fica em "Carregando alertas…").
- **Caminho viável:** abrir o site no Chrome real, resolver o Turnstile uma vez,
  exportar os cookies (`cookies.txt`, ex.: extensão "Get cookies.txt LOCALLY") e rodar
  com `OTT_COOKIE_FILE=cookies.txt`. O cookie expira — precisa renovar manualmente.
- O domínio `.com.br` é server-rendered e **não** tem Turnstile, mas só traz o
  panorama agregado por UF (sem alertas individuais).
- APK: espelhos (APKPure/APKCombo/APKMirror) estão atrás de Cloudflare para `curl`.
  Para analisar o backend do app Android (provavelmente a mesma API PHP, sem Turnstile),
  baixe o APK manualmente (Play Store/APKPure no navegador) e rode `strings` nele —
  próximo passo se quisermos lat/lng dos alertas OTT.

### 2) Fogo Cruzado — fonte alternativa com geo

- Mesma finalidade (tiroteios na Região Metropolitana do Rio), dados abertos do
  Instituto Fogo Cruzado. A página oficial de busca
  (`https://api.fogocruzado.org.br/search`) usa
  `GET api-service.fogocruzado.org.br/api/v2/occurrences` com header `x-api-secret`
  cuja chave pública está embutida no JS do site.
- Parâmetros: `idState` (UUID; RJ = `b112ffbe-17b3-4ad0-8f2a-2038745d1d14`, via `GET /states`),
  `initialdate`, `finaldate`, `page`, `take`.
- Traz lat/lng — ideal para mapa. Registro de token próprio em
  `https://api.fogocruzado.org.br/admin` (a chave embutida pode rotacionar).

## Como rodar (Rust)

Requer Rust estável (`cargo`). O coletor busca OTT (tempo real) + Fogo Cruzado
e grava os JSON commitáveis em `docs/data/`:

```bash
cargo run --release                          # uma coleta: OTT RJ + Fogo 7 dias
cargo run --release -- --state SP            # outra UF
cargo run --release -- --intervalo 30        # polling continuo a cada 30s (local)
```

Saídas commitadas em `docs/data/`: `alertas_ott.json` (histórico deduplicado, máx. 500),
`ocorrencias_fogo.json`, `resumo.json`.
Schema normalizado dos itens: `fonte, id, tipo, data, cidade, bairro, uf, endereco, lat, lng`.

Verificação em 2026-12-28 (Rust): OTT recentes=25 (semana RJ=234, deduplicação ok na 2ª coleta),
Fogo Cruzado RJ 7d=59 ocorrências todas com coordenadas.

## Publicação (GitHub Pages + dados commitados)

Frontend em Vite + TypeScript puro (mesma stack de `mac-cifras/web`: Vite 6, TS,
`src/main.ts` + `style.css`, service worker com precache versionado, deploy via
Actions com `upload-pages-artifact`). Os dados são os JSON commitados em
`docs/data/` — no build eles são copiados para `dist/data/` (em dev, servidos
direto de `docs/data/` pelo plugin em `vite.config.ts`).

1. Suba o repo para o GitHub (branch `main`).
2. Settings → Pages → Source: **GitHub Actions**.
3. Pronto: o workflow publica em `https://<usuario>.github.io/<repo>/`.

Atualização contínua: `.github/workflows/coletar.yml` ("Coletar e publicar") roda a
cada 5 min — coleta Rust, commita `docs/data/`, builda `web/` e faz deploy do Pages
no mesmo run (commits com `GITHUB_TOKEN` não disparam outros workflows). Push em
`web/**` também dispara. A página aberta recarrega os dados a cada 60s.
Para rodar manual: Actions → "Coletar e publicar (Pages)" → Run workflow.
Dev local do frontend: `cd web && npm install && npm run dev`.

## Arquivos

- `src/main.rs` — coletor Rust (OTT `area_report.php` + Fogo Cruzado) → `docs/data/*.json`
- `web/` — frontend Vite+TS do GitHub Pages (mapa Leaflet + lista; filtros e busca)
- `docs/data/` — JSONs versionados (fonte da verdade consumida pelo site)
- `.github/workflows/coletar.yml` — coleta agendada + commit dos dados + deploy Pages

## E o chat do app? (verificado em 2026-12-28)

O chat existe: o changelog da v18.6 (2021) anuncia *"Ability to chat between groups"*,
e o modelo do serviço é citizen-to-citizen — relatos entram por canais/grupos, passam por
validação da equipe e só então viram alerta distribuído (funil Intake → Validation →
Distribution descrito no site oficial). Ou seja: **o feed de alertas (`report-data.php`)
já é a saída curada desse chat**; o chat em si é a matéria-prima bruta.

**Extraído do app instalado no Mac (2026-12-28):** o OTT360 é um app Capacitor
(Angular/Ionic) — o JavaScript completo está em `Wrapper/App.app/public/` no bundle.
Arquitetura encontrada:

- **Chat:** Firebase Realtime Database (`chat_ott/messages/…`, grupo por UF via
  `getChatGroupId(estado)`), refresh de 12s no app (`ott360-config/app-config.json`).
  Leitura anônima testada nos dois bancos (`ott3-b2275`, `otttiroteio`):
  `401 Permission denied` — **exige login Firebase Auth** (e há Firebase App Check no app).
- **Feed de alertas validados:** nós RTDB `posts/<uid>/…` + `postslive/…`, com
  interações via API PHP (`ondetemtiroteio.com/public/api`, espelho do app em
  `public/ott-admin/api`).
- **Achado-chave:** `POST /public/ott-admin/api/area_report.php`
  `{state, bairro, municipio, tipos}` responde **sem login e sem Turnstile** com
  `alerts.recent[]` (últimos 25 alertas do filtro: id, tipo, bairro, município, texto
  livre em `moreinfo`, timestamp no `postid`) + agregados (semana/mês/ano, por tipo,
  top bairros/municípios) + taxonomia de 15 tipos. É a mesma família de dados do
  `report-data.php` do site, mas pela porta do app — vira a fonte de tempo real
  (ver `src/main.rs`; defasagem medida: alerta mais novo ~13 min).

Ou seja: o chat bruto continua gated (conta própria, sem extrair token de ninguém),
mas a saída validada dele — que é o dado que importa — está acessível anonimamente.

Alternativas testadas e descartadas: o canal antigo **@ottrj no Telegram está morto**
(última mensagem em 2021-10-30, formato "OTT-RJ Informa: — HH:MM — Tiros em…");
o X @RJ_OTT republica alertas validados, mas a syndication pública retornou vazia.

Mesmo se o chat ficar acessível, ele é ruidoso por natureza (texto livre, duplicados,
sem coordenadas) e pode conter dados pessoais — sob LGPD, o desenho correto é extrair
só tipo/local/hora e descartar autor e texto. Para tempo real, o polling no feed já
validado tende a ter melhor custo/benefício; o chat só compensa se o backend for
acessível sem conta.

## Comparativo OTT vs Fogo Cruzado — recomendação: combinar

Medições de 2026-12-22 (coletores deste repo):

| Critério | OTT360 | Fogo Cruzado |
|---|---|---|
| Volume RJ | 45 alertas/24h (todos os tipos: tiroteio, arrastão, blitz, trânsito, utilidade) | 67 ocorrências em 7 dias (~9,5/dia), só violência armada |
| Velocidade | minutos (rede de fontes próprias); panorama atualizado às 17:46 de hoje | curadoria jornalística; ocorrência mais recente às 12:00Z, coleta às 20:46Z (~9h de defasagem) |
| Georreferência | alertas web: bairro/cidade, sem lat/lng (geo do app não verificado) | lat/lng em 100% dos registros |
| Cobertura | 22 UFs com alertas em 24h (Brasil inteiro) | 4 UFs (BA, PA, PE, RJ), foco região metropolitana |
| Histórico | relatórios anuais existem, mas atrás do mesmo bloqueio | desde 2016 (47.434 registros no RJ) |
| Acesso técnico | frágil: Turnstile + cookie que expira; sem API oficial | API oficial pública, estável (token próprio via `/admin`) |

**Recomendação:** usar os dois, com papéis distintos.

- **Fogo Cruzado como espinha dorsal** — mapa, histórico e estatística. É a única fonte
  entregável hoje sem gambiarra: API estável e coordenadas precisas.
- **OTT como camada de tempo real** — alerta precoce e tipos que o Fogo não cobre
  (blitz falsa, arrastão, trânsito). Tratar como sinal não-verificado: deduplicar por
  bairro+janela de tempo contra o Fogo e nunca apresentar como confirmação jornalística.
- Se for preciso escolher **uma** fonte para o MVP: Fogo Cruzado. O OTT sozinho não é
  viável hoje (cookie Turnstile + sem coordenadas na web).

Ressalvas da combinação: as contagens não são comparáveis diretamente ("alerta" OTT ≠
"ocorrência de violência armada" Fogo Cruzado) e ambas as fontes pedem crédito
(OTT360 / Instituto Fogo Cruzado) — não apresentar os dados como estatística oficial.

## Próximos passos

1. Medir o TTL do cache do `area_report.php` e a defasagem típica em polling longo; testar cadência de 30s (a do app).
2. Implementar a fusão (schema único já existe nos coletores) com deduplicação bairro+tempo entre OTT e Fogo.
3. Agendamento/persistência (polling + banco) e só depois a interface do app.
4. Opcional: chat bruto via RTDB somente com conta Firebase própria criada para esse fim (nunca reutilizar sessão/token de terceiros).
