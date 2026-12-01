/**
 * "Como funciona uma AEG" — 1080×1920, 30 fps.
 *
 * Composição: fundo + cena 3D (three.js via @remotion/three) + camada 2D
 * (HUD, legenda, gráfico, encerramento) + narração por trecho + trilha.
 * Narração e trilha são opcionais (props): sem elas o vídeo sai mudo.
 */

import React from "react";
import { AbsoluteFill, Audio, OffthreadVideo, Sequence, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { FPS, SEG } from "./dados";
import { estadoEm } from "./estado";
import { Ambiente, Modelo } from "./Modelo";
import { Camera } from "./Camera";
import { NumeroGrande, Impactos, Rotulos, Transicao, Velocidade } from "./Efeitos";
import { Cantos, Final, Fundo, Grafico, Legenda, Topo } from "./Interface";

export type PropsAeg = {
  musica: boolean;
  narracao: boolean;
  /** true quando public/aeg/aeg-3d.mp4 (render do Blender) existe */
  video3d?: boolean;
};

export const VideoAeg: React.FC<PropsAeg> = ({ musica, narracao, video3d = false }) => {
  const frame = useCurrentFrame();
  const { width, height, durationInFrames } = useVideoConfig();
  const t = frame / FPS;
  const e = estadoEm(t);

  // A trilha entra baixa, abaixa mais ainda quando há voz e some no final.
  const volumeMusica = narracao ? 0.16 : 0.5;

  return (
    <AbsoluteFill style={{ background: "#0b0d09" }}>
      {video3d ? (
        <OffthreadVideo src={staticFile("aeg/aeg-3d.mp4")} style={{ width, height, objectFit: "cover" }} muted />
      ) : (
        <Fundo />
      )}
      {!video3d && <ThreeCanvas width={width} height={height} camera={{ fov: 36, near: 0.1, far: 400, position: [0, 4, 30] }}>
        <Ambiente />
        <ambientLight intensity={0.35} />
        <directionalLight position={[8, 10, 12]} intensity={2.4} />
        <directionalLight position={[-10, -4, -6]} intensity={1.2} color="#9fd9b4" />
        <pointLight position={[2, 4, 10]} intensity={60} color="#d9e04f" distance={40} />
        <pointLight position={[-6, -4, 8]} intensity={40} color="#d97a55" distance={36} />
        <Camera t={t} e={e} />
        <Modelo e={e} t={t} opCarcaca={t < SEG[1].ini ? 0.1 : 0.06} />
      </ThreeCanvas>}

      <NumeroGrande t={t} />
      <Velocidade t={t} />
      <Rotulos t={t} e={e} />
      <Grafico t={t} />
      <Impactos t={t} />
      <Topo t={t} />
      <Legenda t={t} />
      <Final t={t} />
      <Transicao t={t} />
      <Cantos />

      {musica && (
        <Audio
          src={staticFile("aeg/musica.mp3")}
          // a faixa tem ~9 s de intro quase muda; a batida entra em 8,95 s
          trimBefore={Math.round(8.95 * FPS)}
          volume={(f) =>
            volumeMusica *
            interpolate(f, [0, 30, durationInFrames - 60, durationInFrames], [0, 1, 1, 0], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            })
          }
        />
      )}
      {narracao &&
        SEG.map((s) =>
          s.arquivo ? (
            <Sequence key={s.id} from={Math.round(s.ini * FPS)} durationInFrames={Math.ceil((s.dur + 0.3) * FPS)} layout="none">
              <Audio src={staticFile(s.arquivo)} />
            </Sequence>
          ) : null,
        )}
    </AbsoluteFill>
  );
};
