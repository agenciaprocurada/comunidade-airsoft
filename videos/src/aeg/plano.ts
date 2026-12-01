/**
 * (Arquivo puro, sem React: também roda no Node para exportar a linha do tempo
 * para o Blender — ver scripts/exportar-aeg.mjs.)
 *
 * Direção de câmera: a arma é horizontal (como na vida real) e o
 * quadro é 9:16, então a câmera trabalha com travellings laterais,
 * zooms e órbitas curtas — nunca com a arma deitada na vertical.
 *
 * Largura útil do quadro ≈ 0,37 × distância (fov vertical ~36°).
 */

import { SEG, clamp01, indiceEm, saida, suave } from "./dados";
import { Estado, EIXO_Y } from "./estado";

type V3 = [number, number, number];
export interface Plano {
  pos: V3;
  alvo: V3;
  fov: number;
}

/** Posição a `d` do alvo, girada `yaw` em torno de Y e elevada `elev`. */
function orbita(alvo: V3, d: number, yaw: number, elev: number): V3 {
  return [
    alvo[0] + Math.sin(yaw) * d * Math.cos(elev),
    alvo[1] + Math.sin(elev) * d,
    alvo[2] + Math.cos(yaw) * d * Math.cos(elev),
  ];
}

function plano(i: number, t: number, e: Estado): Plano {
  const s = SEG[i];
  const local = clamp01((t - s.ini) / s.vdur);
  switch (i) {
    case 0: {
      // arma inteira → mergulho no gearbox
      const k = suave(local * 1.5);
      const alvo: V3 = [5 - 4.5 * k, -0.6 - 0.2 * k, 0];
      const d = 62 - 42 * k;
      return { alvo, pos: orbita(alvo, d, -0.5 + 0.4 * k, 0.12), fov: 36 };
    }
    case 1: {
      // bateria na coronha, depois acompanha o fio até o gearbox
      const k = suave(prog01(local, 0.45, 1));
      const alvo: V3 = [-7.9 + 4.6 * k, 0.9 - 1.6 * k, 0];
      return { alvo, pos: orbita(alvo, 19 - 2 * k, 0.28 - 0.1 * k, 0.1), fov: 36 };
    }
    case 2: {
      const alvo: V3 = [0.2, -3.0, 0];
      return { alvo, pos: orbita(alvo, 14 - 2.5 * local, -0.32 + 0.3 * local, 0.08), fov: 36 };
    }
    case 3: {
      const alvo: V3 = [0.0, -0.5, 0];
      return { alvo, pos: orbita(alvo, 17 - 3 * local, 0.3 - 0.5 * local, 0.1), fov: 36 };
    }
    case 4: {
      // estoura no gearbox e segue a BB cano afora, na horizontal
      const seguir = suave(prog01(local, 0.08, 0.38));
      const ax = 0.4 + (Math.max(4.4, e.bbX - 1.2) - 0.4) * seguir;
      const alvo: V3 = [ax, 0.2 + (EIXO_Y - 0.2) * seguir, 0];
      return { alvo, pos: orbita(alvo, 15 - 7 * seguir, -0.28 + 0.5 * seguir, 0.06), fov: 36 };
    }
    case 5: {
      const alvo: V3 = [4.6, EIXO_Y - 0.6, 0];
      return { alvo, pos: orbita(alvo, 8.2 - 0.8 * local, -0.5 + 0.9 * local, 0.16), fov: 34 };
    }
    case 6: {
      // a BB já fora do hop-up; câmera acompanha por cima do gráfico
      const alvo: V3 = [e.bbX - 0.5, EIXO_Y - 1.2, 0];
      return { alvo, pos: orbita(alvo, 9.5, 0.15 + 0.2 * local, 0.1), fov: 34 };
    }
    default: {
      const alvo: V3 = [6, -0.8, 0];
      return { alvo, pos: orbita(alvo, 70 + 12 * local, 0.35 - 0.7 * local, 0.14), fov: 36 };
    }
  }
}

function prog01(x: number, a: number, b: number): number {
  return clamp01((x - a) / (b - a));
}

/** Chacoalhão e soco de zoom no instante em que a mola é solta. */
function impacto(t: number): number {
  const d = t - SEG[4].ini;
  return d < 0 ? 0 : Math.exp(-d * 5.5);
}

export function planoEm(t: number, e: Estado): Plano {
  const p = planoBase(t, e);
  const k = impacto(t);
  if (k < 0.005) return p;
  const tremor = (n: number) => Math.sin(t * n) * k;
  return {
    pos: [p.pos[0] + tremor(97) * 0.28, p.pos[1] + tremor(131) * 0.28, p.pos[2] + tremor(71) * 0.2],
    alvo: p.alvo,
    fov: p.fov - 6 * k,
  };
}

function planoBase(t: number, e: Estado): Plano {
  const i = indiceEm(t);
  const atual = plano(i, t, e);
  if (i === 0) return atual;
  const w = saida((t - SEG[i].ini) / (0.55 * SEG[i].vdur));
  if (w >= 1) return atual;
  const ant = plano(i - 1, t, e);
  const mix = (a: number, b: number) => a + (b - a) * w;
  return {
    pos: [mix(ant.pos[0], atual.pos[0]), mix(ant.pos[1], atual.pos[1]), mix(ant.pos[2], atual.pos[2])],
    alvo: [mix(ant.alvo[0], atual.alvo[0]), mix(ant.alvo[1], atual.alvo[1]), mix(ant.alvo[2], atual.alvo[2])],
    fov: mix(ant.fov, atual.fov),
  };
}

