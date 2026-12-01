/**
 * Camada de impacto: rótulos presos às peças do 3D (projetados com a
 * mesma câmera do render), palavras de impacto, linhas de velocidade e
 * o flash de transição entre cenas.
 */

import React from "react";
import { COR, FONTE_DADO, FONTE_DISPLAY } from "../tema";
import { SEG, clamp01, indiceEm, prog, saida } from "./dados";
import { Estado, EIXO_Y, PISTAO_COMP } from "./estado";
import { planoEm } from "./Camera";

const HUD = "#d9e04f";
const L = 1080;
const A = 1920;

type V3 = [number, number, number];

/** Projeta um ponto do modelo na tela (px), igual à câmera do three. */
function projetar(p: V3, t: number, e: Estado): [number, number] | null {
  const c = planoEm(t, e);
  const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a: V3, b: V3): V3 => [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
  const norm = (a: V3): V3 => {
    const n = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / n, a[1] / n, a[2] / n];
  };
  const frente = norm(sub(c.alvo, c.pos));
  const dir = norm(cross(frente, [0, 1, 0]));
  const cima = cross(dir, frente);
  const v = sub(p, c.pos);
  const z = dot(v, frente);
  if (z <= 0.1) return null;
  const f = 1 / Math.tan((c.fov * Math.PI) / 360);
  const x = (dot(v, dir) / z) * f * (A / L);
  const y = (dot(v, cima) / z) * f;
  return [L / 2 + (x * L) / 2, A / 2 - (y * A) / 2];
}

interface Rotulo {
  seg: number;
  de: number;
  ate: number;
  ponto: (e: Estado) => V3;
  texto: string;
  /** deslocamento do rótulo em relação ao ponto */
  dx: number;
  dy: number;
}

const ROTULOS: Rotulo[] = [
  // abertura: tour rápido pelas peças
  { seg: 0, de: 0.45, ate: 0.97, ponto: () => [-1.35, -3.4, 0], texto: "MOTOR", dx: 200, dy: 120 },
  { seg: 0, de: 0.58, ate: 0.97, ponto: () => [-1.2, 1.1, 0], texto: "MOLA", dx: -200, dy: -110 },
  { seg: 0, de: 0.7, ate: 0.97, ponto: () => [4.4, 1.4, 0], texto: "HOP-UP", dx: 200, dy: -140 },
  { seg: 1, de: 0.12, ate: 0.55, ponto: () => [-7.9, 1.4, 0], texto: "BATERIA", dx: 160, dy: -170 },
  { seg: 2, de: 0.08, ate: 0.5, ponto: () => [1.1, -3.3, 0], texto: "GATILHO", dx: 190, dy: 150 },
  { seg: 2, de: 0.5, ate: 0.97, ponto: () => [-0.1, -3.0, 0], texto: "CONTATO FECHA", dx: -190, dy: 150 },
  { seg: 3, de: 0.08, ate: 0.5, ponto: () => [-1.35, -3.4, 0], texto: "MOTOR", dx: -190, dy: 70 },
  { seg: 3, de: 0.28, ate: 0.97, ponto: () => [0.7, -1.1, 0], texto: "SETOR DENTADO", dx: 190, dy: 150 },
  { seg: 3, de: 0.5, ate: 0.97, ponto: (e) => [e.pistao - PISTAO_COMP - 0.6, EIXO_Y + 0.45, 0], texto: "MOLA COMPRIME", dx: -190, dy: -150 },
  { seg: 4, de: 0.02, ate: 0.3, ponto: (e) => [e.pistao - 0.6, EIXO_Y + 0.6, 0], texto: "PISTÃO", dx: -190, dy: -130 },
  { seg: 4, de: 0.25, ate: 0.97, ponto: (e) => [e.bbX, EIXO_Y + 0.2, 0], texto: "BB", dx: 150, dy: -140 },
  { seg: 5, de: 0.12, ate: 0.97, ponto: () => [4.35, EIXO_Y + 0.25, 0], texto: "BUCKING (HOP-UP)", dx: -190, dy: -190 },
  { seg: 5, de: 0.42, ate: 0.97, ponto: (e) => [e.bbX, EIXO_Y - 0.1, 0], texto: "GIRA PARA TRÁS", dx: 190, dy: 190 },
];

export const Rotulos: React.FC<{ t: number; e: Estado }> = ({ t, e }) => {
  const i = indiceEm(t);
  return (
    <>
      {ROTULOS.filter((r) => r.seg === i).map((r, k) => {
        const a = prog(t, r.seg, r.de, r.de + 0.06);
        const b = 1 - prog(t, r.seg, r.ate - 0.04, r.ate);
        const vis = Math.min(a, b);
        if (vis <= 0.01) return null;
        const pt = projetar(r.ponto(e), t, e);
        if (!pt) return null;
        const alvoX = r.dx > 0 ? Math.min(L - 420, pt[0] + r.dx) : Math.max(420, pt[0] + r.dx);
        const alvoY = Math.min(A - 420, Math.max(380, pt[1] + r.dy));
        const grow = saida(a);
        const lx = pt[0] + (alvoX - pt[0]) * grow;
        const ly = pt[1] + (alvoY - pt[1]) * grow;
        const direita = r.dx > 0;
        return (
          <div key={k} style={{ position: "absolute", inset: 0, opacity: vis }}>
            <svg width={L} height={A} style={{ position: "absolute", inset: 0 }}>
              <line x1={pt[0]} y1={pt[1]} x2={lx} y2={ly} stroke={HUD} strokeWidth={3} />
              <circle cx={pt[0]} cy={pt[1]} r={14 + 10 * (1 - grow)} fill="none" stroke={HUD} strokeWidth={3} />
              <circle cx={pt[0]} cy={pt[1]} r={5} fill={HUD} />
            </svg>
            <div
              style={{
                position: "absolute",
                left: lx,
                top: ly,
                transform: `translate(${direita ? "0" : "-100%"}, -50%) scale(${0.6 + 0.4 * grow})`,
                transformOrigin: direita ? "left center" : "right center",
                padding: "10px 20px",
                background: "rgba(11,13,9,0.88)",
                border: `3px solid ${HUD}`,
                fontFamily: FONTE_DADO,
                fontSize: 38,
                letterSpacing: "0.1em",
                color: HUD,
                whiteSpace: "nowrap",
              }}
            >
              {r.texto}
            </div>
          </div>
        );
      })}
    </>
  );
};

/* ------------------------- palavras de impacto -------------------------- */

const IMPACTOS = [
  { seg: 2, de: 0.38, ate: 0.62, texto: "CLIQUE!", cor: HUD, rot: -6, y: 560 },
  { seg: 4, de: 0.0, ate: 0.2, texto: "TCHAK!", cor: COR.alerta, rot: 5, y: 540 },
  { seg: 6, de: 0.02, ate: 0.3, texto: "BACKSPIN", cor: HUD, rot: -4, y: 520 },
];

export const Impactos: React.FC<{ t: number }> = ({ t }) => {
  const i = indiceEm(t);
  return (
    <>
      {IMPACTOS.filter((m) => m.seg === i).map((m, k) => {
        const p = prog(t, m.seg, m.de, m.ate);
        if (p <= 0 || p >= 1) return null;
        const entra = Math.min(1, p / 0.18);
        const sai = 1 - clamp01((p - 0.7) / 0.3);
        // estoura grande e assenta, com um leve overshoot
        const esc = 2.4 - 1.4 * saida(entra) + Math.sin(entra * Math.PI) * 0.18;
        return (
          <div
            key={k}
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: m.y,
              textAlign: "center",
              opacity: Math.min(entra * 1.6, 1) * sai,
              transform: `rotate(${m.rot}deg) scale(${esc})`,
              fontFamily: FONTE_DISPLAY,
              fontWeight: 700,
              fontSize: 190,
              lineHeight: 1,
              letterSpacing: "0.02em",
              color: m.cor,
              textShadow: "0 0 40px rgba(217,224,79,0.45), 0 8px 0 #0b0d09",
              WebkitTextStroke: "3px #0b0d09",
            }}
          >
            {m.texto}
          </div>
        );
      })}
    </>
  );
};

/* ---------------------- velocidade, flash e transição -------------------- */

export const Velocidade: React.FC<{ t: number }> = ({ t }) => {
  const p = prog(t, 4, 0.08, 0.7);
  if (p <= 0 || p >= 1) return null;
  const op = Math.sin(p * Math.PI) * 0.65;
  const linhas = Array.from({ length: 16 }, (_, k) => {
    const x = ((k * 197) % 1000) + 40;
    const comp = 220 + ((k * 61) % 300);
    const y = (((t * 2600 + k * 380) % (A + comp)) - comp);
    return <rect key={k} x={x} y={y} width={4} height={comp} fill="#e6f0c8" opacity={0.25 + ((k * 7) % 5) * 0.12} />;
  });
  return (
    <svg width={L} height={A} style={{ position: "absolute", inset: 0, opacity: op }}>
      {linhas}
    </svg>
  );
};

export const Transicao: React.FC<{ t: number }> = ({ t }) => {
  const i = indiceEm(t);
  if (i === 0) return null;
  const d = (t - SEG[i].ini) / 0.45;
  if (d < 0 || d > 1) return null;
  const varre = d * (A + 600) - 300;
  return (
    <>
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: HUD,
          opacity: 0.16 * (1 - d) * (1 - d),
          mixBlendMode: "screen",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: -200,
          right: -200,
          top: varre,
          height: 120,
          background: `linear-gradient(180deg, transparent, ${HUD}aa, transparent)`,
          transform: "rotate(-8deg)",
          opacity: 1 - d,
        }}
      />
    </>
  );
};

/** Número gigante da etapa, marca d'água que "bate" a cada cena. */
export const NumeroGrande: React.FC<{ t: number }> = ({ t }) => {
  const i = indiceEm(t);
  if (i < 1 || i > 6) return null;
  const d = clamp01((t - SEG[i].ini) / 0.5);
  return (
    <div
      style={{
        position: "absolute",
        right: 36,
        top: 330,
        fontFamily: FONTE_DISPLAY,
        fontWeight: 700,
        fontSize: 360,
        lineHeight: 1,
        color: "transparent",
        WebkitTextStroke: `3px ${COR.oliva400}`,
        opacity: 0.4 * saida(d),
        transform: `translateX(${(1 - saida(d)) * 220}px) scale(${1 + (1 - saida(d)) * 0.5})`,
      }}
    >
      {String(i).padStart(2, "0")}
    </div>
  );
};
