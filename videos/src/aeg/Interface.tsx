/**
 * Camada 2D por cima do 3D: HUD do topo, legenda, gráfico do hop-up e
 * encerramento. Tudo na tipografia e nas cores do site.
 */

import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { COR, FONTE_DADO, FONTE_DISPLAY, FONTE_TEXTO } from "../tema";
import { SEG, clamp01, indiceEm, prog, saida, suave } from "./dados";

const HUD = "#d9e04f";

/* ------------------------------ HUD do topo ------------------------------ */

export const Topo: React.FC<{ t: number }> = ({ t }) => {
  const i = indiceEm(t);
  const s = SEG[i];
  const entra = saida((t - s.ini) / 0.5);
  const total = (t - SEG[0].ini) / (SEG[SEG.length - 1].ini + SEG[SEG.length - 1].vdur - SEG[0].ini);
  if (i === SEG.length - 1) return null;
  return (
    <div style={{ position: "absolute", left: 64, right: 64, top: 96 }}>
      <div
        style={{
          fontFamily: FONTE_DADO,
          fontSize: 28,
          letterSpacing: "0.22em",
          color: COR.oliva300,
          opacity: 0.9,
        }}
      >
        COMUNIDADE AIRSOFT // AEG
      </div>
      <div
        style={{
          marginTop: 14,
          fontFamily: FONTE_DISPLAY,
          fontWeight: 700,
          fontSize: i === 0 ? 92 : 84,
          lineHeight: 1,
          textTransform: "uppercase",
          color: COR.tinta,
          transform: `translateX(${(1 - entra) * -90}px) skewX(${(1 - entra) * -12}deg)`,
          opacity: entra,
          letterSpacing: `${(1 - entra) * 0.25}em`,
          textShadow: "0 4px 24px rgba(0,0,0,0.8)",
        }}
      >
        {s.rotulo}
      </div>
      <div
        style={{
          marginTop: 10,
          fontFamily: FONTE_DADO,
          fontSize: 32,
          letterSpacing: "0.12em",
          textTransform: "uppercase",
          color: HUD,
          opacity: entra,
        }}
      >
        {s.sub}
      </div>
      <div style={{ marginTop: 26, height: 6, background: COR.borda }}>
        <div style={{ width: `${clamp01(total) * 100}%`, height: "100%", background: HUD }} />
      </div>
    </div>
  );
};

/* ------------------------------- Legenda -------------------------------- */

interface Trecho {
  palavras: { p: string; ini: number; fim: number }[];
}

/** Quebra a fala em trechos de até 4 palavras, com o tempo de cada palavra. */
function trechos(i: number): Trecho[] {
  const s = SEG[i];
  const ts = s.palavras ?? (() => {
    const ws = s.texto.split(/\s+/);
    const total = ws.reduce((n, w) => n + w.length + 1, 0);
    let c = 0;
    return ws.map((w) => {
      const ini = (c / total) * s.dur;
      c += w.length + 1;
      return { p: w, ini, fim: (c / total) * s.dur };
    });
  })();
  const out: Trecho[] = [];
  let atual: Trecho["palavras"] = [];
  let letras = 0;
  ts.forEach((w) => {
    if (atual.length >= 4 || letras + w.p.length > 24) {
      out.push({ palavras: atual });
      atual = [];
      letras = 0;
    }
    atual.push(w);
    letras += w.p.length + 1;
  });
  if (atual.length) out.push({ palavras: atual });
  return out;
}

export const Legenda: React.FC<{ t: number }> = ({ t }) => {
  const i = indiceEm(t);
  const s = SEG[i];
  const rel = t - s.ini;
  if (rel < 0 || rel > s.dur + 0.15) return null;
  const grupos = trechos(i);
  const g = grupos.find((x) => rel >= x.palavras[0].ini - 0.02 && rel <= x.palavras[x.palavras.length - 1].fim + 0.25)
    ?? grupos.filter((x) => rel >= x.palavras[0].ini).pop();
  if (!g) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: 48,
        right: 48,
        bottom: 240,
        display: "flex",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          background: "rgba(11,13,9,0.78)",
          border: `2px solid ${COR.bordaForte}`,
          padding: "22px 34px",
          textAlign: "center",
          fontFamily: FONTE_DISPLAY,
          fontWeight: 700,
          fontSize: 76,
          lineHeight: 1.08,
          textTransform: "uppercase",
          letterSpacing: "0.01em",
        }}
      >
        {g.palavras.map((w, k) => {
          const ativa = rel >= w.ini - 0.02 && rel <= w.fim + 0.05;
          const dita = rel > w.fim;
          return (
            <span
              key={k}
              style={{
                display: "inline-block",
                color: ativa ? HUD : dita ? COR.tinta : COR.texto2,
                marginRight: k < g.palavras.length - 1 ? 30 : 0,
                transform: `translateY(${(1 - saida((rel - w.ini + 0.12) / 0.2)) * 36}px) scale(${
                  1 + 0.16 * Math.max(0, 1 - (rel - w.ini) / 0.22) * (rel >= w.ini ? 1 : 0)
                })`,
                opacity: rel >= w.ini - 0.12 ? 1 : 0,
                textShadow: ativa ? "0 0 28px rgba(217,224,79,0.55)" : "none",
              }}
            >
              {w.p.replace(/[.,]$/, "")}
            </span>
          );
        })}
      </div>
    </div>
  );
};

/* --------------------------- Gráfico do efeito --------------------------- */

const LARG = 920;
const ALT = 360;

function caminhoSem(u: number) {
  // queda rápida: parábola que toca o chão em ~46% da distância
  const x = u * LARG;
  const k = u / 0.46;
  const y = 40 + (ALT - 80) * Math.min(1, k * k);
  return [x, y] as const;
}
function caminhoCom(u: number) {
  // voa mais reto e mais longe: quase não cai antes dos 80%
  const x = u * LARG;
  const y = 40 - Math.sin(Math.min(1, u * 1.3) * Math.PI * 0.5) * 8 + (ALT - 80) * Math.pow(u, 3.2);
  return [x, y] as const;
}

function polilinha(f: (u: number) => readonly [number, number], ate: number) {
  const pts: string[] = [];
  const n = 60;
  for (let i = 0; i <= n; i++) {
    const u = (i / n) * ate;
    const [x, y] = f(u);
    pts.push(`${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`);
  }
  return pts.join(" ");
}

export const Grafico: React.FC<{ t: number }> = ({ t }) => {
  const a = suave(prog(t, 6, 0, 0.12)) * (1 - suave(prog(t, 6, 0.96, 1)));
  if (a <= 0.01) return null;
  const p = saida(prog(t, 6, 0.1, 0.85));
  const uSem = Math.min(0.46, p * 0.46);
  const uCom = p;
  const [xs, ys] = caminhoSem(uSem);
  const [xc, yc] = caminhoCom(uCom);
  const fim = p >= 1;
  return (
    <div
      style={{
        position: "absolute",
        left: 80,
        right: 80,
        top: 1020,
        opacity: a,
        transform: `translateY(${(1 - a) * 30}px)`,
        background: "rgba(11,13,9,0.82)",
        border: `2px solid ${COR.bordaForte}`,
        padding: "26px 0 18px",
      }}
    >
      <div
        style={{
          fontFamily: FONTE_DADO,
          fontSize: 26,
          letterSpacing: "0.18em",
          color: COR.oliva300,
          textAlign: "center",
        }}
      >
        TRAJETÓRIA DA BB (VISTA DE LADO)
      </div>
      <svg viewBox={`-20 0 ${LARG + 40} ${ALT + 50}`} style={{ width: "100%", marginTop: 8 }}>
        <line x1={-20} x2={LARG + 20} y1={ALT - 20} y2={ALT - 20} stroke={COR.borda} strokeWidth={3} />
        <path d={polilinha(caminhoSem, 0.46)} fill="none" stroke={COR.alerta} strokeWidth={4} strokeDasharray="10 10" opacity={0.35} />
        <path d={polilinha(caminhoSem, uSem / 0.46 * 0.46 || 0.001)} fill="none" stroke={COR.alerta} strokeWidth={6} />
        <path d={polilinha(caminhoCom, uCom || 0.001)} fill="none" stroke={HUD} strokeWidth={6} />
        <circle cx={xs} cy={ys} r={13} fill="#f1e6b8" />
        <circle cx={xc} cy={yc} r={13} fill="#f1e6b8" />
        <text x={uSem >= 0.45 ? caminhoSem(0.46)[0] - 20 : 40} y={ALT + 24} fill={COR.alerta} fontFamily={FONTE_DADO} fontSize={34} letterSpacing={2}>
          SEM HOP-UP: CAI CEDO
        </text>
        <text x={LARG - 520} y={ALT - 120} fill={HUD} fontFamily={FONTE_DADO} fontSize={34} letterSpacing={2} opacity={fim ? 1 : 0.3 + p * 0.7}>
          COM HOP-UP: MAIS LONGE
        </text>
      </svg>
    </div>
  );
};

/* ----------------------------- Encerramento ------------------------------ */

export const Final: React.FC<{ t: number }> = ({ t }) => {
  const i = SEG.length - 1;
  const a = suave((t - SEG[i].ini) / 0.8);
  if (a <= 0) return null;
  return (
    <AbsoluteFill style={{ opacity: a }}>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at center, rgba(11,13,9,0.1) 0%, rgba(11,13,9,0.85) 100%)" }} />
      <div
        style={{
          position: "absolute",
          left: 60,
          right: 60,
          top: 150,
          textAlign: "center",
          transform: `translateY(${(1 - a) * 30}px)`,
        }}
      >
        <Img src={staticFile("logo.webp")} style={{ width: 760, margin: "0 auto", display: "block" }} />
        <div
          style={{
            marginTop: 36,
            fontFamily: FONTE_DISPLAY,
            fontWeight: 700,
            fontSize: 104,
            lineHeight: 1,
            textTransform: "uppercase",
            color: COR.tinta,
          }}
        >
          Aprenda airsoft
          <br />
          <span style={{ color: HUD }}>do jeito certo</span>
        </div>
        <div
          style={{
            marginTop: 36,
            fontFamily: FONTE_DADO,
            fontSize: 40,
            letterSpacing: "0.14em",
            color: COR.oliva300,
          }}
        >
          comunidadeairsoft.com.br
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ------------------------------ Fundo / cantos --------------------------- */

export const Fundo: React.FC = () => (
  <AbsoluteFill
    style={{
      background: `radial-gradient(ellipse at 50% 38%, #1c2314 0%, ${COR.fundo} 70%)`,
    }}
  >
    <AbsoluteFill
      style={{
        backgroundImage: `linear-gradient(${COR.borda}55 1px, transparent 1px), linear-gradient(90deg, ${COR.borda}55 1px, transparent 1px)`,
        backgroundSize: "90px 90px",
        opacity: 0.45,
      }}
    />
  </AbsoluteFill>
);

export const Cantos: React.FC = () => {
  const c = { position: "absolute" as const, width: 70, height: 70, borderColor: COR.oliva400, opacity: 0.8 };
  return (
    <>
      <div style={{ ...c, left: 36, top: 36, borderLeft: "4px solid", borderTop: "4px solid" }} />
      <div style={{ ...c, right: 36, top: 36, borderRight: "4px solid", borderTop: "4px solid" }} />
      <div style={{ ...c, left: 36, bottom: 36, borderLeft: "4px solid", borderBottom: "4px solid" }} />
      <div style={{ ...c, right: 36, bottom: 36, borderRight: "4px solid", borderBottom: "4px solid" }} />
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 60,
          textAlign: "center",
          fontFamily: FONTE_TEXTO,
          fontSize: 0,
        }}
      />
    </>
  );
};
