import React from "react";
import { Composition, registerRoot } from "remotion";
import "../index.css";
import { FPS, QUADROS, Reel } from "./Reel";

const Raiz: React.FC = () => (
  <Composition id="ReelTransporte" component={Reel} fps={FPS} width={1080} height={1920} durationInFrames={QUADROS} />
);

registerRoot(Raiz);
