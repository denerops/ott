// Tipos dos JSON commitados em docs/data/ (gerados pelo coletor Rust).

export interface Alerta {
  fonte: string;
  id: string | number | null;
  postid: string | null;
  tipo: string | null;
  tipo_codigo: string | null;
  data: string | null;
  cidade: string | null;
  bairro: string | null;
  uf: string | null;
  endereco: string | null;
  lat: number | null;
  lng: number | null;
  evento: string | null;
  mais_info: string | null;
  acao_policial: boolean | null;
  geo_aproximada: boolean | null;
}

export interface Resumo {
  gerado_em: string;
  uf: string;
  ott_alertas_armazenados: number;
  ott_semana: number | null;
  ott_mes: number | null;
  ott_ano: number | null;
  fogo_ocorrencias: number;
  fogo_periodo_dias: number;
}

export interface ArquivoAlertas {
  gerado_em: string;
  fonte: string;
  alertas: Alerta[];
}

export interface ArquivoOcorrencias {
  gerado_em: string;
  fonte: string;
  ocorrencias: Alerta[];
}

/** Ponto do arquivo mensal do coletor (docs/data/arquivo/AAAA-MM.json). */
export interface ArquivoItem {
  id: string;
  fonte: string;
  tipo: string | null;
  ts: string | null;
  bairro: string | null;
  cidade: string | null;
  lat: number | null;
  lng: number | null;
  aprox: boolean;
}

export interface ArquivoMensal {
  fonte: string;
  itens: ArquivoItem[];
}

/** Estatisticas mensais ISP-RJ agregadas por bairro (chave "municipio|bairro" dobrados). */
export interface IspDados {
  gerado_em: string;
  fonte: string;
  referencia: string;
  indicadores: { codigo: string; nome: string }[];
  bairros: Record<string, { meses: { ano: number; mes: number; valores: number[] }[] }>;
}

export interface UtilidadeAlerta {
  id: string;
  titulo: string | null;
  severidade: string | null;
  cor: string | null;
  detalhes: string | null;
  inicio: string | null;
  fim: string | null;
  municipios: string[];
  lat: number | null;
  lng: number | null;
}

export interface ArquivoUtilidade {
  gerado_em: string;
  fonte: string;
  alertas: UtilidadeAlerta[];
}
