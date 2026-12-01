/**
 * Kits para iniciante: a pergunta do /biolink e as páginas /kit-iniciante/<slug>.
 *
 * Para trocar um produto, mude o nome e o link aqui e ponha a foto em
 * src/assets/kit/<código do meli.la>.webp.
 *
 * Sem preço de propósito: muda toda semana no Mercado Livre.
 */

export interface Produto {
  /** O código do final do link meli.la. É também o nome do arquivo da foto. */
  codigo: string;
  nome: string;
  /** Diferença entre opções do mesmo item. */
  detalhe?: string;
}

export interface Grupo {
  item: string;
  /** Com mais de um produto, são alternativas: a pessoa escolhe um. */
  produtos: Produto[];
}

export interface Kit {
  slug: string;
  titulo: string;
  apoio: string;
  grupos: Grupo[];
}

export const linkProduto = (codigo: string) => `https://meli.la/${codigo}`;

const OCULOS_GENESIS: Grupo = {
  item: "Óculos",
  produtos: [
    { codigo: "2YbMTCt", nome: "Óculos Uvex Genesis S3200hs Anti-embaçante", detalhe: "Lente transparente" },
    { codigo: "146Uje1", nome: "Óculos Uvex Genesis S3201hs Anti-embaçante", detalhe: "Lente marrom (escura)" },
  ],
};

const BONE: Produto = { codigo: "1Lh9qBt", nome: "Boné Tático Militar Aba Curva Snapback" };
const LUVA: Grupo = {
  item: "Luva",
  produtos: [{ codigo: "2jd5ZGb", nome: "Luva Tática de Airsoft e Paintball com Proteção" }],
};
const COTURNO_ACERO: Grupo = {
  item: "Bota",
  produtos: [{ codigo: "1rupW1C", nome: "Coturno Tático Acero Tiger Pró" }],
};

export const KITS: Kit[] = [
  {
    slug: "economico",
    titulo: "Kit Econômico",
    apoio: "Menor custo para começar",
    grupos: [
      OCULOS_GENESIS,
      { item: "Colete", produtos: [{ codigo: "13eLvnp", nome: "Colete Tático Molle Modular G.A.R Ajustável" }] },
      { item: "Bandoleira", produtos: [{ codigo: "2HbVwL5", nome: "Bandoleira Rossi 2 Pontas Reforçada" }] },
      { item: "Bota", produtos: [{ codigo: "29D1KVe", nome: "Coturno Tático Antiderrapante" }] },
      { item: "Boné", produtos: [BONE] },
      LUVA,
    ],
  },
  {
    slug: "custo-beneficio",
    titulo: "Kit Melhor Custo-Benefício",
    apoio: "Equilíbrio entre preço e qualidade",
    grupos: [
      OCULOS_GENESIS,
      { item: "Colete", produtos: [{ codigo: "1DqvSDu", nome: "Colete Tático Votagoo Modular Nylon S-IRR" }] },
      { item: "Bandoleira", produtos: [{ codigo: "2SQtDGU", nome: "Bandoleira Tática 2 Pontas Ajustável" }] },
      COTURNO_ACERO,
      { item: "Boné", produtos: [BONE] },
      LUVA,
    ],
  },
  {
    slug: "qualidade",
    titulo: "Kit Qualidade",
    apoio: "Maior custo, foco em qualidade",
    grupos: [
      {
        item: "Óculos",
        produtos: [{ codigo: "2ts46pF", nome: "Óculos Uvex Stealth Antiembaçante" }],
      },
      { item: "Colete", produtos: [{ codigo: "1BAhQZ5", nome: "Colete Tático Votagoo Modular Molle S-MS Pro" }] },
      {
        item: "Bandoleira",
        produtos: [
          { codigo: "1Dcrfru", nome: "Bandoleira Tática Invictus Attach 2.0 2 Pontas" },
          { codigo: "2Cq9cS7", nome: "Bandoleira Tática Votagoo 2 Pontos em Nylon" },
        ],
      },
      COTURNO_ACERO,
      {
        item: "Boné ou chapéu",
        produtos: [BONE, { codigo: "1xhUYdT", nome: "Chapéu Bucket Tático com Bolso Interno" }],
      },
      LUVA,
    ],
  },
];
