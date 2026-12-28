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
