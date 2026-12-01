/**
 * O estado da AEG em cada instante `t` (segundos).
 *
 * Uma função pura: dado o tempo, devolve a posição de cada peça. Nada de
 * física de verdade — cada movimento é amarrado ao progresso da fala que
 * o explica, para o desenho nunca ficar adiantado nem atrasado em relação
 * à narração.
 *
 * Eixos do modelo: o cano aponta para +X, o "para cima" da AEG é +Y e a
 * câmera olha de +Z. Índices de cena: 0 gancho · 1 bateria · 2 gatilho ·
 * 3 engrenagens · 4 disparo · 5 hop-up · 6 efeito · 7 final.
 */

import { DURACAO_FRAMES, FPS, SEG, clamp01, prog, saida, suave } from "./dados";

/** Altura do eixo do cilindro/cano. */
export const EIXO_Y = 0.55;

/** Geometria do mecanismo (ver Modelo.tsx). */
export const PISTAO_COMP = 1.6;
export const SETOR_C = 0.7;
export const SETOR_R = 1.0;

/** Velocidade relativa do motor: 0 parado, 1 a toda. */
function motor(t: number): number {
  const sobe = suave(prog(t, 2, 0.45, 1));
  const desce = 1 - suave(prog(t, 5, 0, 0.35));
  return sobe * desce;
}

/** Ângulo acumulado do rotor (integral da velocidade), uma amostra por frame. */
const ROTOR: number[] = (() => {
  const v: number[] = [0];
  for (let f = 1; f <= DURACAO_FRAMES; f++) {
    v.push(v[f - 1] + (motor(f / FPS) * 16) / FPS);
  }
  return v;
})();

function rotorEm(t: number): number {
  const f = Math.min(DURACAO_FRAMES, Math.max(0, t * FPS));
  const a = Math.floor(f);
  const b = Math.min(DURACAO_FRAMES, a + 1);
  return ROTOR[a] + (ROTOR[b] - ROTOR[a]) * (f - a);
}

export interface Estado {
  motor: number;
  rotor: number;
  /** ângulo do setor dentado (rad); as outras engrenagens derivam dele */
  setor: number;
  /** posição X da face frontal do pistão */
  pistao: number;
  /** 0 mola solta, 1 totalmente comprimida (para o brilho) */
  tensao: number;
  gatilho: number;
  contato: number;
  /** corrente no fio 1 e no fio 2 (0..1) */
  fio1: number;
  fio2: number;
  bateria: number;
  /** pulso de ar: 0 apagado, 0..1 correndo */
  ar: number;
  bbX: number;
  bbVisivel: boolean;
  bbGiro: number;
  seta: number;
  /** o evento na horizontal: 0 é o instante de maior câmera lenta */
  disparoU: number;
  /** BBs extras em voo (tiro automático da abertura e do final) */
  extras: number[];
}

export const PISTAO_FRENTE = 2.3;
export const PISTAO_TRAS = 0.7;
export const CANO_FIM = 24;

/**
 * Tiro automático: o motor gira a rotação constante e tudo o mais DERIVA
 * do ângulo do setor dentado — o pistão só recua enquanto há dentes
 * engatados (1,6 rad) e é solto quando eles acabam. É a mesma mecânica
 * das cenas explicadas, só que em ciclo.
 */
const PERIODO = 0.9;
function laco(t: number): Estado {
  const w = (Math.PI * 2) / PERIODO;
  const th = w * t;
  const tm = th % (Math.PI * 2);
  let pistao: number;
  if (tm < 1.6) pistao = PISTAO_FRENTE - (PISTAO_FRENTE - PISTAO_TRAS) * (tm / 1.6);
  else pistao = PISTAO_TRAS + (PISTAO_FRENTE - PISTAO_TRAS) * saida((tm - 1.6) / 0.3);
  const extras: number[] = [];
  const n = Math.floor(t / PERIODO);
  for (let k = n - 1; k <= n; k++) {
    const dt = t - ((k * Math.PI * 2 + 1.7) / w);
    if (dt > 0 && dt < 0.55) extras.push(3.9 + 62 * dt);
  }
  const solta = tm >= 1.6 && tm < 2.4 ? (tm - 1.6) / 0.8 : 0;
  return {
    motor: 1,
    rotor: 16 * t,
    setor: th,
    pistao,
    tensao: tm < 1.6 ? tm / 1.6 : Math.max(0, 1 - (tm - 1.6) / 0.3),
    gatilho: 1,
    contato: 1,
    fio1: 1,
    fio2: 1,
    bateria: 1,
    ar: solta > 0 && solta < 1 ? solta : 0,
    bbX: 0,
    bbVisivel: false,
    bbGiro: 0,
    seta: 0,
    disparoU: 0,
    extras,
  };
}

export function estadoEm(t: number): Estado {
  if (t < SEG[1].ini || t >= SEG[7].ini) return laco(t);
  // Gatilho puxado do segmento 2 até o início do 5.
  const puxa = suave(prog(t, 2, 0.15, 0.45));
  const solta = suave(prog(t, 5, 0, 0.3));
  const gatilho = puxa * (1 - solta);
  const contato = suave(prog(t, 2, 0.35, 0.55)) * (1 - solta);

  // Pistão: recua no 3, solta no começo do 4.
  const recuo = suave(prog(t, 3, 0.05, 0.95));
  const soltaU = clamp01(prog(t, 4, 0, 0.12));
  const volta = saida(soltaU);
  let pistao = PISTAO_FRENTE - (PISTAO_FRENTE - PISTAO_TRAS) * recuo;
  if (t >= SEG[4].ini) pistao = PISTAO_TRAS + (PISTAO_FRENTE - PISTAO_TRAS) * volta;
  if (t >= SEG[5].ini) pistao = PISTAO_FRENTE;

  const setor =
    1.6 * recuo +
    (t >= SEG[4].ini ? 4.4 * (0.8 * prog(t, 4, 0, 1) + (t >= SEG[5].ini ? 0.2 * prog(t, 5, 0, 0.35) : 0)) : 0);

  // BB.
  const dispU = clamp01(prog(t, 4, 0.1, 0.9));
  let bbX = 3.9;
  let bbVisivel = t < SEG[7].ini;
  if (t >= SEG[4].ini) bbX = 3.9 + 20 * Math.pow(dispU, 1.6);
  if (t >= SEG[5].ini) bbX = 3.6 + 2.6 * suave(prog(t, 5, 0.05, 1));
  if (t >= SEG[6].ini) bbX = 6.2 + 9 * prog(t, 6, 0, 1);
  if (t >= SEG[7].ini) bbVisivel = false;

  const inicioGiro = SEG[5].ini + 0.3 * SEG[5].vdur;
  const bbGiro = t >= inicioGiro ? 14 * (t - inicioGiro) : 0;

  const air = t >= SEG[4].ini ? clamp01(prog(t, 4, 0, 0.35)) : 0;

  return {
    motor: motor(t),
    rotor: rotorEm(t),
    setor,
    pistao,
    tensao: t < SEG[4].ini ? recuo : 1 - volta,
    gatilho,
    contato,
    fio1: suave(prog(t, 1, 0.2, 0.6)) * (1 - solta),
    fio2: contato > 0.9 ? 1 - solta : 0,
    bateria: suave(prog(t, 1, 0, 0.4)),
    ar: air > 0 && air < 1 ? air : 0,
    bbX,
    bbVisivel,
    bbGiro,
    seta: 0,
    disparoU: dispU,
    extras: [],
  };
}
