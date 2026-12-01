/**
 * Reel "3 coisas para olhar antes de gastar com upgrade".
 * Mesmo modelo de src/reel/. Tempos em segundos da GRAVAÇÃO ORIGINAL;
 * os trechos mantidos estão em cortes.json (quadros).
 * Mídia fora do repositório: renderizar com --public-dir.
 */
import React from "react";
import {
  AbsoluteFill,
  Audio,
  Img,
  OffthreadVideo,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { COR, FONTE_DADO, FONTE_DISPLAY, FONTE_TEXTO } from "../tema";
import palavras from "./palavras.json";
import cortes from "./cortes.json";

export const FPS = 30;
const IMPACTO = 5.15;

/** Trechos mantidos: [quadro inicial, quadro final] na gravação, e onde caem na saída. */
const TRECHOS = (() => {
  let saida = 0;
  return (cortes as [number, number][]).map(([a, b]) => {
    const x = { a, b, em: saida };
    saida += b - a;
    return x;
  });
})();
export const QUADROS = TRECHOS.reduce((s, x) => s + x.b - x.a, 0);

/** segundo da gravação → quadro da saída (o que caiu numa pausa vai para o corte) */
const q = (s: number) => {
  const f = Math.round(s * FPS);
  for (const x of TRECHOS) if (f < x.b) return x.em + Math.max(0, f - x.a);
  return QUADROS;
};
/** quadro da saída → índice do trecho e segundo da gravação */
const trechoDe = (f: number) => {
  let i = 0;
  while (i < TRECHOS.length - 1 && f >= TRECHOS[i + 1].em) i++;
  return i;
};
const segDe = (f: number) => {
  const x = TRECHOS[trechoDe(f)];
  return (x.a + f - x.em) / FPS;
};

const preso = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** Segundo atual do vídeo inteiro (fora de Sequence). */
const useSeg = () => segDe(useCurrentFrame());

/* --------------------------- tela dividida --------------------------- */

const MEIO = 960;
// [início, fim] em segundos da gravação
const DIVIDIDA: [number, number][] = [[0, 5.9], [15.5, 21.9], [27.7, 35.4], [36.8, 40.65], [45.5, 57.95], [58.2, 61.95], [65.2, 70.3], [73.4, 99]];

/** 0 = tela cheia, 1 = dividida (com transição curta; o gancho já abre dividido). */
const useDivisao = () => {
  const f = useCurrentFrame();
  let p = 0;
  for (const [a, b] of DIVIDIDA) {
    const ia = q(a);
    const ib = b > 90 ? QUADROS + 20 : q(b);
    if (f < ia || f >= ib) continue;
    const entra = ia === 0 ? 1 : interpolate(f, [ia, ia + 7], [0, 1], { ...preso, easing: (x) => 1 - Math.pow(1 - x, 3) });
    const sai = interpolate(f, [ib - 5, ib], [1, 0], preso);
    p = Math.max(p, Math.min(entra, sai));
  }
  return p;
};

const useEntrada = (de: number, rigidez = 180) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  return spring({ frame: f - q(de), fps, config: { damping: 14, stiffness: rigidez, mass: 0.7 } });
};

/* ------------------------------ câmera ------------------------------ */

// [início em s, escala inicial, escala final] — corte seco + aproximação lenta
const CAMERA: [number, number, number][] = [
  [0, 1.0, 1.0],
  [5.9, 1.0, 1.05],
  [10.4, 1.17, 1.21],
  [13.75, 1.02, 1.07],
  [21.9, 1.18, 1.23],
  [26.4, 1.0, 1.06],
  [35.4, 1.1, 1.14],
  [40.65, 1.22, 1.26],
  [44.05, 1.02, 1.08],
  [61.95, 1.18, 1.22],
  [65.2, 1.05, 1.08],
  [70.3, 1.16, 1.22],
  [73.4, 1.05, 1.08],
  [80, 1.08, 1.08],
];

const Fala: React.FC = () => {
  const f = useCurrentFrame();
  const t = useSeg();
  const p = useDivisao();
  let i = 0;
  while (i < CAMERA.length - 2 && t >= CAMERA[i + 1][0]) i++;
  const [ini, a, b] = CAMERA[i];
  const base = interpolate(t, [ini, CAMERA[i + 1][0]], [a, b], preso);
  const soco = interpolate(t - ini, [0, 0.22], [0.035, 0], preso);
  // alterna o enquadramento a cada pausa removida: o corte seco vira troca de plano
  const alterna = trechoDe(f) % 2 ? 0.055 : 0;
  const cheia = base + soco + alterna;
  const escala = cheia + (1 + (cheia - 1) * 0.25 - cheia) * p;
  return (
    <div style={{ position: "absolute", left: 0, width: 1080, top: MEIO * p, height: 1920 - MEIO * p, overflow: "hidden" }}>
      {/* dividida: sobe o quadro para o boné ficar logo abaixo da emenda */}
      <div style={{ position: "absolute", left: 0, top: -230 * p, width: 1080, height: 1920, transform: `scale(${escala})`, transformOrigin: `50% ${30 - 13 * p}%` }}>
        {TRECHOS.map((x) => {
          const dura = x.b - x.a;
          return (
            <Sequence key={x.a} from={x.em} durationInFrames={dura} layout="none">
              <OffthreadVideo
                src={staticFile("fala.mp4")}
                trimBefore={x.a}
                volume={(v) => interpolate(v, [0, 1, dura - 1, dura], [0.35, 1, 1, 0.35], preso)}
                style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover" }}
              />
            </Sequence>
          );
        })}
      </div>
    </div>
  );
};

/* ------------------------- imagens de exemplo ------------------------- */

type Mov = { de: [number, number, number]; ate: [number, number, number] }; // escala, x, y

const Exemplo: React.FC<{ src: string; ini: number; fim: number; mov: Mov; foco: string }> = ({ src, ini, fim, mov, foco }) => {
  const f = useCurrentFrame();
  const dur = q(fim) - q(ini);
  const v = (k: 0 | 1 | 2) => interpolate(f, [0, dur], [mov.de[k], mov.ate[k]], preso);
  const entra = interpolate(f, [0, 6], [0, 1], preso);
  return (
    <AbsoluteFill style={{ opacity: entra, overflow: "hidden", background: COR.fundo }}>
      <Img
        src={staticFile(src)}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          objectPosition: foco,
          transform: `translate(${v(1)}px, ${v(2)}px) scale(${v(0) + interpolate(f, [0, 7], [0.12, 0], preso)})`,
          filter: `blur(${interpolate(f, [0, 6], [14, 0], preso)}px)`,
        }}
      />
      <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(11,13,9,.25) 0%, transparent 35%, transparent 55%, rgba(11,13,9,.7) 100%)" }} />
    </AbsoluteFill>
  );
};

const EXEMPLOS: { src: string; ini: number; fim: number; mov: Mov; foco: string }[] = [
  { src: "bbs.jpg", foco: "60% 50%", ini: 15.5, fim: 22.15, mov: { de: [1.04, 0, 0], ate: [1.18, -20, 0] } },
  { src: "oculos.jpg", foco: "50% 36%", ini: 36.8, fim: 40.9, mov: { de: [1.04, 0, 0], ate: [1.18, 0, 25] } },
  { src: "cano.jpg", foco: "45% 50%", ini: 45.5, fim: 58.2, mov: { de: [1.03, 0, 0], ate: [1.22, 25, 0] } },
  { src: "armeiro.jpg", foco: "50% 50%", ini: 65.2, fim: 70.55, mov: { de: [1.16, -25, 0], ate: [1.04, 10, 0] } },
];

/* ------------------------------ gancho ------------------------------ */

const Gancho: React.FC = () => {
  const f = useCurrentFrame();
  const t = segDe(f);
  // O quadro 0 já mostra o título inteiro (vira a capa do Reels).
  const soco = interpolate(f, [0, 9], [1.06, 1], { ...preso, easing: (x) => 1 - Math.pow(1 - x, 3) });
  const batida = t >= IMPACTO && t < 5.9 ? Math.sin((t - IMPACTO) * 55) * 12 * (1 - (t - IMPACTO) / 0.61) : 0;
  const pulso = t >= IMPACTO ? interpolate(t, [IMPACTO, 5.42, 5.75], [0, 0.03, 0], preso) : 0;
  const brilho = interpolate(((f / FPS) % 2.2) / 2.2, [0, 1], [-60, 160]);
  return (
    <AbsoluteFill style={{ background: COR.fundo, overflow: "hidden" }}>
      <Img src={staticFile("titulo.jpg")} style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover", filter: "blur(40px) brightness(.28)", transform: "scale(1.2)" }} />
      <Img
        src={staticFile("titulo.jpg")}
        style={{
          position: "absolute",
          left: 30,
          top: 262,
          width: 1020,
          height: 577,
          transform: `translateX(${batida}px) scale(${soco + pulso})`,
          boxShadow: "0 18px 60px rgba(0,0,0,.7)",
        }}
      />
      <AbsoluteFill style={{ background: `linear-gradient(115deg, transparent ${brilho - 12}%, rgba(255,255,255,.09) ${brilho}%, transparent ${brilho + 12}%)` }} />
    </AbsoluteFill>
  );
};

/** Painel de cima: desce quando a tela divide, com a linha da emenda junto. */
const Painel: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const p = useDivisao();
  if (p <= 0) return null;
  return (
    <>
      <div style={{ position: "absolute", left: 0, width: 1080, top: -MEIO * (1 - p), height: MEIO, overflow: "hidden", background: COR.fundo }}>{children}</div>
      <div style={{ position: "absolute", left: 0, width: 1080, top: MEIO * p - 4, height: 8, background: COR.oliva300 }} />
    </>
  );
};

/* ------------------------------ clarão ------------------------------ */

const CORTES = [5.9, 13.75, 15.5, 26.4, 27.7, 36.8, 44.05, 45.5, 58.2, 65.2, 73.4];

const Clarao: React.FC = () => {
  const t = useSeg();
  const o = Math.max(0, ...CORTES.map((c) => (t >= c ? interpolate(t - c, [0, 0.2], [0.3, 0], preso) : 0)));
  return <AbsoluteFill style={{ background: COR.oliva100, opacity: o, mixBlendMode: "screen" }} />;
};

/* ------------------------------ cartões ------------------------------ */

const recorte = "polygon(2% 0, 100% 0, 98% 100%, 0 100%)";

const CartaoCoisa: React.FC<{ ini: number; fim: number; n: number; linhas: string[] }> = ({ ini, fim, n, linhas }) => {
  const t = useSeg();
  const e = useEntrada(ini);
  const e2 = useEntrada(ini + 0.18);
  if (t < ini || t > fim) return null;
  const sai = interpolate(t, [fim - 0.2, fim], [1, 0], preso);
  return (
    <div style={{ position: "absolute", left: 90, width: 815, top: 990, opacity: sai, display: "flex", flexDirection: "column", alignItems: "center" }}>
      <div style={{ transform: `translateY(${(1 - e) * 60}px) scale(${0.6 + 0.4 * e}) rotate(-2deg)`, opacity: Math.min(1, e), background: COR.latao, color: COR.fundo, fontFamily: FONTE_DISPLAY, fontWeight: 700, fontSize: 62, padding: "0 44px 6px", clipPath: recorte, textTransform: "uppercase", letterSpacing: 2 }}>
        Coisa nº {n}
      </div>
      <div style={{ marginTop: -4, transform: `translateX(${(1 - e2) * -900}px)`, background: "rgba(11,13,9,.92)", border: `4px solid ${COR.oliva300}`, padding: "16px 36px 22px", textAlign: "center" }}>
        {linhas.map((l) => (
          <div key={l} style={{ fontFamily: FONTE_DISPLAY, fontWeight: 700, fontSize: 70, lineHeight: 1.02, color: COR.tinta, textTransform: "uppercase" }}>{l}</div>
        ))}
      </div>
    </div>
  );
};

/** Contador "1/3" no topo, logo abaixo da faixa que o Reels cobre. */
const Contador: React.FC = () => {
  const t = useSeg();
  const n = t >= 44.05 ? 3 : t >= 26.4 ? 2 : 1;
  if (t < 13.75 || t > 57.95) return null;
  return (
    <div style={{ position: "absolute", top: 238, left: 66, display: "flex", gap: 10, alignItems: "center", background: "rgba(11,13,9,.8)", padding: "10px 18px", border: `2px solid ${COR.bordaForte}` }}>
      {[1, 2, 3].map((i) => (
        <div key={i} style={{ width: 52, height: 12, background: i <= n ? COR.oliva300 : COR.borda }} />
      ))}
      <span style={{ fontFamily: FONTE_DADO, color: COR.tinta, fontSize: 30, marginLeft: 6 }}>{n}/3</span>
    </div>
  );
};

const Check: React.FC = () => (
  <svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke={COR.fundo} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12.5l5 5L20 6.5" /></svg>
);

const Lista: React.FC<{ itens: [number, string][]; ate: number; topo: number; numerada?: boolean }> = ({ itens, ate, topo, numerada }) => {
  const t = useSeg();
  const { fps } = useVideoConfig();
  const f = useCurrentFrame();
  if (t < itens[0][0] || t >= ate) return null;
  return (
    <div style={{ position: "absolute", left: 120, width: 760, top: topo }}>
      {itens.map(([ini, txt], i) => {
        const e = spring({ frame: f - q(ini), fps, config: { damping: 14, stiffness: 170 } });
        return t >= ini ? (
          <div key={txt} style={{ transform: `translateX(${(1 - e) * -700}px)`, display: "flex", alignItems: "center", gap: 20, background: "rgba(11,13,9,.92)", borderLeft: `10px solid ${COR.oliva300}`, padding: "10px 24px 12px", marginBottom: 14 }}>
            <div style={{ width: 62, height: 62, background: COR.oliva300, display: "flex", alignItems: "center", justifyContent: "center" }}><Check /></div>
            <span style={{ fontFamily: FONTE_DISPLAY, fontWeight: 700, fontSize: 56, color: COR.tinta, textTransform: "uppercase" }}>{numerada ? `${i + 1}. ` : ""}{txt}</span>
          </div>
        ) : null;
      })}
    </div>
  );
};

const Selo: React.FC<{ ini: number; fim: number; topo: number; cima: string; baixo: string; cor?: string }> = ({ ini, fim, topo, cima, baixo, cor = COR.alerta }) => {
  const t = useSeg();
  const e = useEntrada(ini, 240);
  if (t < ini || t > fim) return null;
  return (
    <div style={{ position: "absolute", left: 130, width: 750, top: topo, textAlign: "center", opacity: Math.min(1, e) * interpolate(t, [fim - 0.18, fim], [1, 0], preso), transform: `scale(${1.7 - 0.7 * e}) rotate(-3deg)` }}>
      <div style={{ display: "inline-block", background: "rgba(11,13,9,.92)", border: `6px solid ${cor}`, padding: "12px 34px 18px" }}>
        <div style={{ fontFamily: FONTE_DISPLAY, fontWeight: 600, fontSize: 48, color: COR.tinta, textTransform: "uppercase", letterSpacing: 1 }}>{cima}</div>
        <div style={{ fontFamily: FONTE_DISPLAY, fontWeight: 700, fontSize: 74, lineHeight: 1, color: cor, textTransform: "uppercase" }}>{baixo}</div>
      </div>
    </div>
  );
};

/** Voo da BB: gira e vai longe; sobe com hop-up demais; cai cedo com pouco. */
const VooBB: React.FC = () => {
  const t = useSeg();
  if (t < 27.65 || t >= 35.45) return null;
  const fase = t >= 33.2 ? 2 : t >= 31.15 ? 1 : 0;
  const CURVAS = [
    { p1: [540, 620], p2: [930, 610], cor: COR.oliva300, ini: 28.1, dura: 2.4, cima: "Hop-up dá giro à BB", baixo: "Ela voa mais longe" },
    { p1: [590, 660], p2: [900, 480], cor: COR.alerta, ini: 31.4, dura: 1.2, cima: "A BB sobe?", baixo: "Hop-up demais" },
    { p1: [520, 610], p2: [700, 850], cor: "#e8b84c", ini: 33.35, dura: 1.1, cima: "Cai cedo?", baixo: "Pode ter de menos" },
  ];
  const c = CURVAS[fase];
  const p0 = [170, 640];
  const u = interpolate(t, [c.ini, c.ini + c.dura], [0, 1], preso);
  const em = (k: 0 | 1) => (1 - u) * (1 - u) * p0[k] + 2 * (1 - u) * u * c.p1[k] + u * u * c.p2[k];
  return (
    <AbsoluteFill style={{ background: COR.papel }}>
      <AbsoluteFill style={{ backgroundImage: `linear-gradient(${COR.borda} 2px, transparent 2px), linear-gradient(90deg, ${COR.borda} 2px, transparent 2px)`, backgroundSize: "90px 90px", opacity: 0.35 }} />
      <div style={{ position: "absolute", left: 90, width: 900, top: 330, textAlign: "center", fontFamily: FONTE_DISPLAY, textTransform: "uppercase" }}>
        <div style={{ fontWeight: 600, fontSize: 60, color: COR.tinta }}>{c.cima}</div>
        <div style={{ fontWeight: 700, fontSize: 84, lineHeight: 1, color: c.cor }}>{c.baixo}</div>
      </div>
      <svg width="1080" height="960" viewBox="0 0 1080 960" style={{ position: "absolute", left: 0, top: 0 }}>
        <path d="M 170 640 Q 540 620 930 610" fill="none" stroke={COR.tinta} strokeWidth="5" strokeDasharray="16 18" opacity={fase ? 0.4 : 0.15} />
        {u > 0.01 ? <path d={`M 170 640 Q ${c.p1[0]} ${c.p1[1]} ${c.p2[0]} ${c.p2[1]}`} fill="none" stroke={c.cor} strokeWidth="14" pathLength={1} strokeDasharray={`${u} 1`} /> : null}
        <rect x="70" y="612" width="96" height="56" rx="8" fill={COR.bordaForte} />
        <g transform={`translate(${em(0)} ${em(1)}) rotate(${-t * 620})`}>
          <circle r="34" fill="#ffffff" />
          <path d="M -20 0 A 20 20 0 0 1 12 -16" fill="none" stroke={COR.fundo} strokeWidth="6" strokeLinecap="round" />
          <path d="M 5 -25 L 18 -15 L 3 -9 Z" fill={COR.fundo} />
        </g>
      </svg>
      {fase ? <div style={{ position: "absolute", right: 110, top: 550, fontFamily: FONTE_DADO, fontSize: 30, color: COR.tinta, opacity: 0.7 }}>- - regulado</div> : null}
    </AbsoluteFill>
  );
};

const FundoOrdem: React.FC = () => {
  const t = useSeg();
  if (t < 58.15 || t >= 62.0) return null;
  return (
    <AbsoluteFill style={{ background: COR.papel }}>
      <div style={{ position: "absolute", left: 90, width: 900, top: 280, textAlign: "center", fontFamily: FONTE_DISPLAY, fontWeight: 700, textTransform: "uppercase", lineHeight: 1.1 }}>
        <div style={{ fontSize: 72, color: COR.tinta }}>A ordem importa</div>
        <div style={{ fontSize: 52, color: COR.latao }}>Simples e barato primeiro</div>
      </div>
    </AbsoluteFill>
  );
};

const Final: React.FC = () => {
  const t = useSeg();
  const e = useEntrada(73.5);
  const e2 = useEntrada(73.7);
  const botao = useEntrada(74.6);
  if (t < 73.35) return null;
  const clicou = t >= 75.85;
  const aperto = interpolate(t, [75.73, 75.85, 76.03], [1, 0.9, 1], preso);
  return (
    <AbsoluteFill style={{ background: COR.fundo }}>
      <AbsoluteFill style={{ backgroundImage: `linear-gradient(${COR.borda} 2px, transparent 2px), linear-gradient(90deg, ${COR.borda} 2px, transparent 2px)`, backgroundSize: "90px 90px", opacity: 0.35, transform: `scale(${1 + Math.max(0, t - 73.4) * 0.03})` }} />
      <div style={{ position: "absolute", left: 90, width: 900, top: 262, textAlign: "center" }}>
        <Img src={staticFile("logo.webp")} style={{ width: 480, filter: "brightness(0) invert(1)", transform: `scale(${0.7 + 0.3 * e})` }} />
        <div style={{ marginTop: 36, fontFamily: FONTE_DISPLAY, fontWeight: 700, fontSize: 72, color: COR.tinta, textTransform: "uppercase", lineHeight: 1.05, opacity: Math.min(1, e2) }}>
          Quer mais <span style={{ color: COR.oliva300 }}>dicas?</span>
        </div>
        <div style={{ marginTop: 36, display: "inline-block", transform: `scale(${Math.max(0, botao) * aperto})`, background: clicou ? COR.fundo : COR.oliva300, border: `5px solid ${COR.oliva300}`, padding: "6px 60px 14px", fontFamily: FONTE_DISPLAY, fontWeight: 700, fontSize: 68, color: clicou ? COR.oliva300 : COR.fundo, textTransform: "uppercase" }}>
          {clicou ? "Salvo ✓" : "Salvar vídeo"}
        </div>
        <div style={{ marginTop: 20, fontFamily: FONTE_DISPLAY, fontWeight: 600, fontSize: 52, color: COR.tinta, textTransform: "uppercase", opacity: interpolate(t, [76.15, 76.35], [0, 1], preso) }}>E mande para um amigo</div>
        <div style={{ marginTop: 16, fontFamily: FONTE_DADO, fontSize: 34, color: COR.latao }}>comunidadeairsoft.com.br</div>
      </div>
    </AbsoluteFill>
  );
};

/* ------------------------------ legendas ------------------------------ */

type Palavra = { t: string; i: number; f: number };

const DESTAQUE = /^(airsoft|réplica|upgrade|três|bb|qualidade|gramaturas|peso|trajetória|irregular|hop-up|sobe|cedo|proteção|olhos|cano|borrachinha|sujeiras|gasta|barato|armeiro|salve|dicas)\W*$/i;

/** Blocos curtos: até 3 palavras / 17 letras, sempre quebrando na pontuação. */
const BLOCOS: Palavra[][] = (() => {
  const blocos: Palavra[][] = [];
  let atual: Palavra[] = [];
  for (const p of palavras as Palavra[]) {
    const letras = [...atual, p].map((x) => x.t).join(" ").length;
    if (atual.length && (atual.length >= 3 || letras > 17 || p.i - atual[atual.length - 1].f > 0.5)) {
      blocos.push(atual);
      atual = [];
    }
    atual.push(p);
    if (/[.,?!]$/.test(p.t)) {
      blocos.push(atual);
      atual = [];
    }
  }
  if (atual.length) blocos.push(atual);
  return blocos;
})();

const Legendas: React.FC = () => {
  const f = useCurrentFrame();
  const t = segDe(f);
  const p = useDivisao();
  const { fps } = useVideoConfig();
  if (t < 5.9) return null;
  let k = -1;
  for (let i = 0; i < BLOCOS.length; i++) if (t >= BLOCOS[i][0].i - 0.04) k = i;
  if (k < 0) return null;
  const bloco = BLOCOS[k];
  const prox = BLOCOS[k + 1]?.[0].i ?? 99;
  if (t > Math.min(prox, bloco[bloco.length - 1].f + 0.6)) return null;
  const e = spring({ frame: f - q(bloco[0].i - 0.04), fps, config: { damping: 15, stiffness: 260, mass: 0.5 } });
  return (
    <div style={{ position: "absolute", left: 160, width: 750, top: p > 0.97 ? 908 : 1340, display: "flex", flexWrap: "wrap", justifyContent: "center", alignContent: "flex-start", columnGap: 14, rowGap: 8, transform: `scale(${0.86 + 0.14 * e})` }}>
      {bloco.map((p, i) => {
        const fimAtivo = bloco[i + 1]?.i ?? 99;
        const ativo = t >= p.i - 0.04 && t < fimAtivo - 0.04;
        const chave = DESTAQUE.test(p.t);
        return (
          <span
            key={`${p.i}-${i}`}
            style={{
              fontFamily: FONTE_DISPLAY,
              fontWeight: 700,
              fontSize: 88,
              lineHeight: 1.08,
              textTransform: "uppercase",
              padding: "0 14px 8px",
              background: ativo ? COR.oliva300 : "transparent",
              clipPath: ativo ? recorte : undefined,
              color: ativo ? COR.fundo : chave ? "#e8b84c" : "#ffffff",
              WebkitTextStroke: ativo ? "0" : `12px ${COR.fundo}`,
              paintOrder: "stroke fill",
              textShadow: ativo ? "none" : "0 6px 18px rgba(0,0,0,.65)",
            }}
          >
            {p.t.replace(/[.,]$/, "")}
          </span>
        );
      })}
    </div>
  );
};

/* --------------------------- efeitos sonoros --------------------------- */

// Os arquivos vêm no volume máximo; a voz é baixa. Por isso os ganhos pequenos.
const GANHO = { reveal: 0.14, impacto: 0.16, whoosh: 0.12, pop: 0.38, clique: 0.45 } as const;

// [efeito, segundo da gravação, ajuste em quadros]
const SONS: [keyof typeof GANHO, number, number?][] = [
  ["reveal", 0], // título entra
  ["impacto", IMPACTO], // "upgrade"
  ["whoosh", 5.9, -3], // sai o título
  ["pop", 10.4], // olhe 3 coisas
  ["impacto", 13.75], // coisa nº 1
  ["whoosh", 15.5, -1],
  ["pop", 15.95], ["pop", 17.4], ["pop", 18.4],
  ["pop", 20.45], // peso muda a trajetória
  ["pop", 23.75], // upgrade não resolve
  ["impacto", 26.4], // coisa nº 2
  ["whoosh", 27.7, -1], // voo da BB
  ["pop", 31.4], ["pop", 33.35],
  ["whoosh", 36.8, -1], // óculos
  ["pop", 38.9],
  ["pop", 40.85], // regule de novo
  ["impacto", 44.05], // coisa nº 3
  ["whoosh", 45.5, -1], // cano
  ["pop", 47.2], ["pop", 51.95],
  ["whoosh", 58.2, -1], // ordem
  ["pop", 59.65], ["pop", 60.45], ["pop", 61.15],
  ["pop", 62.9], // ainda ruim?
  ["whoosh", 65.2, -1], // armeiro
  ["pop", 67.3],
  ["whoosh", 73.4, -1], // chamada final
  ["clique", 75.85, -1], // salvar
];

const Efeitos: React.FC = () => (
  <>
    {SONS.map(([nome, s, ajuste = 0]) => (
      <Sequence key={`${nome}-${s}`} from={Math.max(0, q(s) + ajuste)} layout="none">
        <Audio src={staticFile(`sfx-${nome}.mp3`)} volume={GANHO[nome]} />
      </Sequence>
    ))}
  </>
);

/* ------------------------------ montagem ------------------------------ */

export const Reel: React.FC = () => (
  <AbsoluteFill style={{ background: COR.fundo, fontFamily: FONTE_TEXTO }}>
    <Efeitos />
    <Fala />
    <Painel>
      {EXEMPLOS.map((x) => (
        <Sequence key={x.src} from={q(x.ini)} durationInFrames={q(x.fim) - q(x.ini)} layout="none">
          <Exemplo {...x} />
        </Sequence>
      ))}
      <VooBB />
      <Lista itens={[[15.95, "Qualidade"], [17.4, "Gramatura (peso)"], [18.4, "Marca"]]} ate={20.4} topo={560} />
      <FundoOrdem />
      <Lista itens={[[59.65, "BB"], [60.45, "Hop-up"], [61.15, "Cano e borrachinha"]]} ate={62.0} topo={470} numerada />
      <Final />
      <Sequence durationInFrames={q(5.9) + 6} layout="none">
        <Gancho />
      </Sequence>
    </Painel>
    <Contador />
    <CartaoCoisa ini={13.75} fim={15.45} n={1} linhas={["A qualidade", "da sua BB"]} />
    <CartaoCoisa ini={26.4} fim={27.65} n={2} linhas={["A regulagem", "do hop-up"]} />
    <CartaoCoisa ini={44.05} fim={45.45} n={3} linhas={["O cano e a", "borrachinha"]} />
    <Selo ini={10.4} fim={13.7} topo={1030} cima="Antes de comprar peça" baixo="Olhe 3 coisas" cor={COR.latao} />
    <Selo ini={20.45} fim={21.9} topo={640} cima="Mudar o peso" baixo="Muda a trajetória" cor={COR.latao} />
    <Selo ini={23.75} fim={26.3} topo={1030} cima="BB irregular?" baixo="Upgrade não resolve" />
    <Selo ini={38.9} fim={40.65} topo={660} cima="Teste em local seguro" baixo="Proteja os olhos" cor={COR.latao} />
    <Selo ini={40.85} fim={43.95} topo={1030} cima="Trocou o peso da BB?" baixo="Regule de novo" cor={COR.latao} />
    <Selo ini={47.2} fim={50.95} topo={660} cima="Cano com sujeira" baixo="Desvia a BB" />
    <Selo ini={51.95} fim={57.9} topo={660} cima="Borrachinha gasta" baixo="Ou mal encaixada" />
    <Selo ini={62.9} fim={65.15} topo={1030} cima="Testou tudo?" baixo="Ainda ruim?" />
    <Selo ini={67.3} fim={70.25} topo={660} cima="Antes de trocar peça" baixo="Fale com um armeiro" cor={COR.latao} />
    <Legendas />
    <Clarao />
  </AbsoluteFill>
);
