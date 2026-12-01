// Entrada do exportador: roda a MESMA lógica do vídeo (estado + câmera)
// quadro a quadro e devolve os números para o Blender aplicar.
import { DURACAO_FRAMES, FPS, SEG } from "../src/aeg/dados";
import { estadoEm } from "../src/aeg/estado";
import { planoEm } from "../src/aeg/plano";

export function linhaDoTempo() {
  const quadros = [];
  for (let f = 0; f < DURACAO_FRAMES; f++) {
    const t = f / FPS;
    const e = estadoEm(t);
    const c = planoEm(t, e);
    quadros.push({ f, e, c });
  }
  return {
    fps: FPS,
    frames: DURACAO_FRAMES,
    segmentos: SEG.map((s) => ({ id: s.id, ini: s.ini, vdur: s.vdur })),
    quadros,
  };
}
