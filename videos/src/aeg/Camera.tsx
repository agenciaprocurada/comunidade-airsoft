/**
 * Aplica o plano de câmera (src/aeg/plano.ts) na câmera do three.
 * (Usado só na pré-visualização three.js; o vídeo final vem do Blender.)
 */

import React, { useLayoutEffect } from "react";
import { useThree } from "@react-three/fiber";
import type { Estado } from "./estado";
import { planoEm } from "./plano";

export { planoEm };

export const Camera: React.FC<{ t: number; e: Estado }> = ({ t, e }) => {
  const { camera } = useThree();
  const p = planoEm(t, e);
  useLayoutEffect(() => {
    const c = camera as import("three").PerspectiveCamera;
    c.up.set(0, 1, 0);
    c.position.set(...p.pos);
    c.fov = p.fov;
    c.near = 0.1;
    c.far = 400;
    c.updateProjectionMatrix();
    c.lookAt(...p.alvo);
  });
  return null;
};
