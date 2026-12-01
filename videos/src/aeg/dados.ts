/**
 * Roteiro e relógio do vídeo "Como funciona uma AEG" (9:16).
 *
 * Tudo é derivado do roteiro: cada trecho tem um texto, e a duração dele
 * vem da narração gravada (src/aeg/narracao.json, gerado por
 * `npm run aeg:narrar`). Enquanto a narração não existe, a duração é
 * ESTIMADA pelo número de palavras — o vídeo já renderiza (mudo), e quando
 * o áudio entra, a animação inteira se reajusta sozinha.
 *
 * Para mudar uma fala: edite `ROTEIRO` e rode `npm run aeg:narrar` de novo.
 */

import narracaoBruta from "./narracao.json";

export const FPS = 30;

export interface Palavra {
  p: string;
  ini: number;
  fim: number;
}

interface Gravacao {
  arquivo: string;
  duracao: number;
  palavras?: Palavra[];
}

const gravacoes = narracaoBruta as Record<string, Gravacao>;

export const ROTEIRO = [
  {
    id: "gancho",
    texto: "Você sabe o que acontece dentro da sua AEG, quando você aperta o gatilho?",
    rotulo: "AEG POR DENTRO",
    sub: "Arma elétrica de airsoft",
  },
  {
    id: "bateria",
    texto: "Tudo começa na bateria. Ela manda energia para o motor.",
    rotulo: "01 · BATERIA",
    sub: "Fonte de energia",
  },
  {
    id: "gatilho",
    texto: "Ao puxar o gatilho, o circuito fecha, e o motor começa a girar.",
    rotulo: "02 · GATILHO",
    sub: "Circuito fechado",
  },
  {
    id: "engrenagens",
    texto: "O motor gira as engrenagens, que puxam o pistão para trás e comprimem a mola.",
    rotulo: "03 · ENGRENAGENS",
    sub: "Mola sendo comprimida",
  },
  {
    id: "disparo",
    texto: "Quando a engrenagem solta, a mola empurra o pistão de volta. O ar comprimido arremessa a BB pelo cano.",
    rotulo: "04 · DISPARO",
    sub: "Ar comprimido empurra a BB",
  },
  {
    id: "hopup",
    texto: "No caminho, a BB passa pelo hop-up: uma borrachinha que faz ela girar para trás.",
    rotulo: "05 · HOP-UP",
    sub: "Borracha (bucking) cria o giro",
  },
  {
    id: "efeito",
    texto: "Esse giro cria sustentação. Sem hop-up, a BB cai rápido. Com ele, voa mais longe e mais reta.",
    rotulo: "06 · EFEITO",
    sub: "Backspin gera sustentação",
  },
  {
    id: "final",
    texto: "Tudo isso acontece em um piscar de olhos. Siga e aprenda mais sobre airsoft na Comunidade Airsoft.",
    rotulo: "COMUNIDADE AIRSOFT",
    sub: "comunidadeairsoft.com.br",
  },
] as const;

const PALAVRAS_POR_SEGUNDO = 2.6;
const ABERTURA = 0.5; // silêncio antes da primeira fala
const FOLGA = 0.3; // respiro entre falas
const CAUDA = 2.0; // tempo de tela depois da última fala
const MINIMO = 3.0; // nenhuma cena fica abaixo disso

export interface Segmento {
  id: string;
  texto: string;
  rotulo: string;
  sub: string;
  /** início da fala, em segundos */
  ini: number;
  /** duração da fala */
  dur: number;
  /** duração visual: vai até o início da próxima cena */
  vdur: number;
  palavras: Palavra[] | null;
  arquivo: string | null;
}

function montar(): Segmento[] {
  let cursor = ABERTURA;
  const itens = ROTEIRO.map((r) => {
    const g = gravacoes[r.id];
    const estimada = r.texto.split(/\s+/).length / PALAVRAS_POR_SEGUNDO + 0.4;
    const dur = Math.max(g ? g.duracao : estimada, MINIMO);
    const seg = {
      ...r,
      ini: cursor,
      dur,
      vdur: dur + FOLGA,
      palavras: g?.palavras ?? null,
      arquivo: g?.arquivo ?? null,
    };
    cursor += dur + FOLGA;
    return seg;
  });
  itens[itens.length - 1].vdur += CAUDA;
  return itens;
}

export const SEG = montar();
export const DURACAO_S = SEG[SEG.length - 1].ini + SEG[SEG.length - 1].vdur;
export const DURACAO_FRAMES = Math.ceil(DURACAO_S * FPS);

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const suave = (x: number) => {
  const c = clamp01(x);
  return c * c * (3 - 2 * c);
};
export const saida = (x: number) => 1 - Math.pow(1 - clamp01(x), 3);

/** Qual segmento está no ar em `t` (segundos). */
export function indiceEm(t: number): number {
  for (let i = SEG.length - 1; i >= 0; i--) {
    if (t >= SEG[i].ini - 1e-6) return i;
  }
  return 0;
}

/** Progresso 0..1 dentro de uma janela [a,b] (frações) do segmento `i`. */
export function prog(t: number, i: number, a = 0, b = 1): number {
  const s = SEG[i];
  return clamp01((t - (s.ini + a * s.vdur)) / ((b - a) * s.vdur));
}
