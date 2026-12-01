/**
 * Reel "Como transportar sua réplica de airsoft": PODE x MAS NÃO PODE.
 * Mesmo modelo de src/reel2/. Tempos em segundos da GRAVAÇÃO ORIGINAL;
 * os trechos mantidos estão em cortes.json (quadros).
 * O quadro 0 é a capa. Mídia fora do repositório: renderizar com --public-dir.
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

export const FPS = 25;
/** segundo da gravação em que a capa sai */
const FIM_CAPA = 5.09;
const VERMELHO = "#e5483b";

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
const DIVIDIDA: [number, number][] = [[10.0, 21.95], [23.0, 28.1], [32.9, 41.13], [42.3, 48.2], [53.4, 67.35], [70.9, 99]];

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
  [0, 1.0, 1.04],
  [5.09, 1.12, 1.16],
  [8.75, 1.0, 1.05],
  [16.45, 1.1, 1.14],
  [21.71, 1.02, 1.06],
  [28.1, 1.18, 1.23],
  [31.83, 1.0, 1.06],
  [36.4, 1.12, 1.16],
  [41.13, 1.02, 1.07],
  [48.2, 1.17, 1.23],
  [52.79, 1.0, 1.05],
  [59.7, 1.1, 1.14],
  [67.4, 1.2, 1.25],
  [70.9, 1.03, 1.1],
  [89, 1.1, 1.1],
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
      <div style={{ position: "absolute", left: 0, top: -165 * p, width: 1080, height: 1920, transform: `scale(${escala})`, transformOrigin: `50% ${30 - 13 * p}%` }}>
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
  { src: "case.webp", foco: "48% 60%", ini: 10.0, fim: 16.6, mov: { de: [1.04, 0, 0], ate: [1.18, 0, 20] } },
  { src: "ponta.webp", foco: "33% 50%", ini: 32.9, fim: 41.35, mov: { de: [1.03, 0, 0], ate: [1.18, 20, 0] } },
  { src: "nota.webp", foco: "50% 50%", ini: 42.3, fim: 48.4, mov: { de: [1.04, 0, 0], ate: [1.15, 0, -20] } },
  { src: "campo.webp", foco: "50% 50%", ini: 53.4, fim: 59.9, mov: { de: [1.04, 15, 0], ate: [1.18, -15, 0] } },
];

/* ------------------------------- capa ------------------------------- */

const linha = { fontFamily: FONTE_DISPLAY, fontWeight: 700, textTransform: "uppercase", lineHeight: 1, whiteSpace: "nowrap", textShadow: "0 8px 30px rgba(0,0,0,.85)" } as const;

/** Arte da capa. No quadro 0 usa a foto parada; depois fica por cima do vídeo. */
export const Capa: React.FC<{ parada?: boolean }> = ({ parada }) => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fim = q(FIM_CAPA);
  const sai = parada ? 0 : interpolate(f, [fim - 6, fim], [0, 1], preso);
  const pulso = parada ? 0 : interpolate(f, [fps * 1.2, fps * 1.35, fps * 1.6], [0, 0.025, 0], preso);
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      {parada || f === 0 ? <Img src={staticFile("capa-fundo.png")} style={{ position: "absolute", width: "100%", height: "100%" }} /> : null}
      <AbsoluteFill style={{ opacity: 1 - sai }}>
        <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(11,13,9,.55) 0%, transparent 16%, transparent 38%, rgba(11,13,9,.82) 49%, rgba(11,13,9,.82) 76%, rgba(11,13,9,.35) 100%)" }} />
        <Img src={staticFile("logo.webp")} style={{ position: "absolute", left: 50, top: 262, width: 300, filter: "brightness(0) invert(1) drop-shadow(0 4px 14px rgba(0,0,0,.9))" }} />
        <div style={{ position: "absolute", left: 0, width: 1080, top: 850, display: "flex", flexDirection: "column", alignItems: "center", transform: `translateY(${sai * 120}px) scale(${1 + pulso})` }}>
          <div style={{ ...linha, fontSize: 106, color: "#ffffff" }}>Como transportar</div>
          <div style={{ ...linha, fontSize: 196, color: "#ffffff", marginTop: 8 }}>Sua réplica</div>
          <div style={{ ...linha, fontSize: 154, color: COR.oliva300, marginTop: 4 }}>de airsoft</div>
          <div style={{ ...linha, textShadow: "none", marginTop: 26, fontSize: 114, color: COR.fundo, background: "#e8b84c", padding: "4px 52px 18px", clipPath: recorte, transform: "rotate(-2deg)" }}>Corretamente</div>
          <div style={{ display: "flex", gap: 26, marginTop: 44 }}>
            {[["✓ Pode", COR.oliva300, COR.fundo], ["✕ Não pode", VERMELHO, "#ffffff"]].map(([txt, fundo, cor]) => (
              <div key={txt} style={{ ...linha, textShadow: "none", fontSize: 66, color: cor, background: fundo, padding: "8px 34px 16px" }}>{txt}</div>
            ))}
          </div>
        </div>
      </AbsoluteFill>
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

const CORTES = [5.09, 10.0, 16.45, 22.05, 28.1, 32.1, 36.4, 41.8, 48.2, 53.17, 59.7, 67.45, 70.9, 82.0];

const Clarao: React.FC = () => {
  const t = useSeg();
  const o = Math.max(0, ...CORTES.map((c) => (t >= c ? interpolate(t - c, [0, 0.2], [0.3, 0], preso) : 0)));
  return <AbsoluteFill style={{ background: COR.oliva100, opacity: o, mixBlendMode: "screen" }} />;
};

/* ------------------------------ cartões ------------------------------ */

const recorte = "polygon(2% 0, 100% 0, 98% 100%, 0 100%)";

const TOPICOS = [8.75, 21.71, 31.83, 41.13, 52.79];
const FIM_TOPICOS = 67.4;

/** Contador "1/5" no topo, logo abaixo da faixa que o Reels cobre. */
const Contador: React.FC = () => {
  const t = useSeg();
  if (t < TOPICOS[0] || t >= FIM_TOPICOS) return null;
  const n = TOPICOS.filter((x) => t >= x).length;
  return (
    <div style={{ position: "absolute", top: 232, left: 66, display: "flex", gap: 10, alignItems: "center", background: "rgba(11,13,9,.82)", padding: "10px 18px", border: `2px solid ${COR.bordaForte}` }}>
      {TOPICOS.map((x, i) => (
        <div key={x} style={{ width: 40, height: 12, background: i < n ? COR.oliva300 : COR.borda }} />
      ))}
      <span style={{ fontFamily: FONTE_DADO, color: COR.tinta, fontSize: 30, marginLeft: 6 }}>{n}/5</span>
    </div>
  );
};

// [início, pode?, texto]
const VEREDITOS: [number, boolean, string][] = [
  [9.13, true, "Pode carregar"], [16.45, false, "Mas não pode"],
  [22.05, true, "Pode transportar"], [28.1, false, "Mas não pode"],
  [32.1, true, "Pode personalizar"], [36.4, false, "Mas não pode"],
  [41.8, true, "Pode e deve levar"], [48.2, false, "Mas não pode"],
  [53.17, true, "Pode tirar da case"], [59.7, false, "Mas não pode"],
];

/** Selo fixo que diz em que lado o assunto está. */
const Veredito: React.FC = () => {
  const f = useCurrentFrame();
  const t = useSeg();
  const { fps } = useVideoConfig();
  const p = useDivisao();
  let k = -1;
  for (let i = 0; i < VEREDITOS.length; i++) if (t >= VEREDITOS[i][0]) k = i;
  if (k < 0 || t >= FIM_TOPICOS || t >= (TOPICOS.find((x) => x > VEREDITOS[k][0]) ?? 99)) return null;
  const [ini, pode, texto] = VEREDITOS[k];
  const e = spring({ frame: f - q(ini), fps, config: { damping: 13, stiffness: 230, mass: 0.6 } });
  const treme = !pode ? Math.sin((t - ini) * 60) * 14 * Math.max(0, 1 - (t - ini) / 0.45) : 0;
  return (
    <div style={{ position: "absolute", left: 0, width: 1080, top: p > 0.5 ? 318 : 890, display: "flex", justifyContent: "center", transform: `translateX(${treme}px) scale(${1.6 - 0.6 * e}) rotate(-2deg)`, opacity: Math.min(1, e * 1.5) }}>
      <div style={{ fontFamily: FONTE_DISPLAY, fontWeight: 700, fontSize: 76, textTransform: "uppercase", background: pode ? COR.oliva300 : VERMELHO, color: pode ? COR.fundo : "#ffffff", padding: "2px 44px 14px", clipPath: recorte, whiteSpace: "nowrap" }}>
        {pode ? "✓ " : "✕ "}{texto}
      </div>
    </div>
  );
};

const Check: React.FC = () => (
  <svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke={COR.fundo} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12.5l5 5L20 6.5" /></svg>
);

const Xis: React.FC = () => (
  <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="4.5" strokeLinecap="round"><path d="M5 5l14 14M19 5L5 19" /></svg>
);

const Lista: React.FC<{ itens: [number, string][]; ini?: number; ate: number; topo: number; proibido?: boolean }> = ({ itens, ate, topo, proibido }) => {
  const t = useSeg();
  const { fps } = useVideoConfig();
  const f = useCurrentFrame();
  if (t < itens[0][0] || t >= ate) return null;
  const cor = proibido ? VERMELHO : COR.oliva300;
  return (
    <div style={{ position: "absolute", left: 110, width: 800, top: topo }}>
      {itens.map(([ini, txt]) => {
        const e = spring({ frame: f - q(ini), fps, config: { damping: 14, stiffness: 170 } });
        return t >= ini ? (
          <div key={txt} style={{ transform: `translateX(${(1 - e) * -700}px)`, display: "flex", alignItems: "center", gap: 20, background: "rgba(11,13,9,.92)", borderLeft: `10px solid ${cor}`, padding: "5px 22px 7px", marginBottom: 8 }}>
            <div style={{ width: 52, height: 52, flexShrink: 0, background: cor, display: "flex", alignItems: "center", justifyContent: "center" }}>{proibido ? <Xis /> : <Check />}</div>
            <span style={{ fontFamily: FONTE_DISPLAY, fontWeight: 700, fontSize: 48, color: COR.tinta, textTransform: "uppercase" }}>{txt}</span>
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

/** Fundo em grade para os quadros sem foto. */
const Quadro: React.FC<{ ini: number; fim: number; titulo: string; tom?: string }> = ({ ini, fim, titulo, tom }) => {
  const t = useSeg();
  if (t < ini || t >= fim) return null;
  return (
    <AbsoluteFill style={{ background: COR.papel }}>
      <AbsoluteFill style={{ backgroundImage: `linear-gradient(${COR.borda} 2px, transparent 2px), linear-gradient(90deg, ${COR.borda} 2px, transparent 2px)`, backgroundSize: "90px 90px", opacity: 0.35, transform: `scale(${1 + (t - ini) * 0.012})` }} />
      {tom ? <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 65%, ${tom}40, transparent 70%)` }} /> : null}
      <div style={{ position: "absolute", left: 90, width: 900, top: 436, textAlign: "center", fontFamily: FONTE_DISPLAY, fontWeight: 600, fontSize: 52, color: COR.latao, textTransform: "uppercase" }}>{titulo}</div>
    </AbsoluteFill>
  );
};

const Final: React.FC = () => {
  const t = useSeg();
  const e = useEntrada(82.1);
  const e2 = useEntrada(82.3);
  const botao = useEntrada(83.0);
  if (t < 81.95) return null;
  const clicou = t >= 83.7;
  const aperto = interpolate(t, [83.58, 83.7, 83.88], [1, 0.9, 1], preso);
  return (
    <AbsoluteFill style={{ background: COR.fundo }}>
      <AbsoluteFill style={{ backgroundImage: `linear-gradient(${COR.borda} 2px, transparent 2px), linear-gradient(90deg, ${COR.borda} 2px, transparent 2px)`, backgroundSize: "90px 90px", opacity: 0.35, transform: `scale(${1 + Math.max(0, t - 82) * 0.03})` }} />
      <div style={{ position: "absolute", left: 90, width: 900, top: 262, textAlign: "center" }}>
        <Img src={staticFile("logo.webp")} style={{ width: 480, filter: "brightness(0) invert(1)", transform: `scale(${0.7 + 0.3 * e})` }} />
        <div style={{ marginTop: 36, fontFamily: FONTE_DISPLAY, fontWeight: 700, fontSize: 72, color: COR.tinta, textTransform: "uppercase", lineHeight: 1.05, opacity: Math.min(1, e2) }}>
          Gostou do <span style={{ color: COR.oliva300 }}>vídeo?</span>
        </div>
        <div style={{ marginTop: 36, display: "inline-block", transform: `scale(${Math.max(0, botao) * aperto})`, background: clicou ? COR.fundo : COR.oliva300, border: `5px solid ${COR.oliva300}`, padding: "6px 60px 14px", fontFamily: FONTE_DISPLAY, fontWeight: 700, fontSize: 68, color: clicou ? COR.oliva300 : COR.fundo, textTransform: "uppercase" }}>
          {clicou ? "Salvo ✓" : "Salvar vídeo"}
        </div>
        <div style={{ marginTop: 20, fontFamily: FONTE_DISPLAY, fontWeight: 600, fontSize: 52, color: COR.tinta, textTransform: "uppercase", opacity: interpolate(t, [84.0, 84.2], [0, 1], preso) }}>E mande para um amigo</div>
        <div style={{ marginTop: 16, fontFamily: FONTE_DADO, fontSize: 34, color: COR.latao }}>comunidadeairsoft.com.br</div>
      </div>
    </AbsoluteFill>
  );
};

/* ------------------------------ legendas ------------------------------ */

type Palavra = { t: string; i: number; f: number };

const DESTAQUE = /^(airsoft|réplica|porta-malas|mostra|cintura|magazine|bateria|gás|disparo|ponta|laranja|vermelha|nota|fiscal|documento|campo|policial|calma|salva)\W*$/i;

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
  if (t < FIM_CAPA) return null;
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
  ["reveal", 1.4], // capa
  ["whoosh", FIM_CAPA, -3],
  ["pop", 6.4], // pode x não pode
  ["impacto", 9.13], // 1 pode
  ["whoosh", 10.0, -1],
  ["pop", 11.5], ["pop", 14.1],
  ["impacto", 16.45],
  ["pop", 17.7], ["pop", 18.44], ["pop", 19.4], ["pop", 20.5],
  ["impacto", 22.05], // 2 pode
  ["whoosh", 23.0, -1],
  ["pop", 23.92], ["pop", 24.55], ["pop", 25.6], ["pop", 26.85],
  ["impacto", 28.1],
  ["pop", 29.6],
  ["impacto", 32.1], // 3 pode
  ["whoosh", 32.9, -1],
  ["pop", 34.3],
  ["impacto", 36.4],
  ["pop", 38.62], ["pop", 38.9], ["pop", 39.35],
  ["impacto", 41.8], // 4 pode
  ["whoosh", 42.3, -1],
  ["pop", 42.7], ["pop", 43.4], ["pop", 45.7],
  ["impacto", 48.2],
  ["pop", 49.45],
  ["impacto", 53.17], // 5 pode
  ["whoosh", 53.4, 2],
  ["pop", 54.6], ["pop", 57.1],
  ["impacto", 59.7],
  ["pop", 61.95], ["pop", 62.55], ["pop", 63.35], ["pop", 65.7],
  ["impacto", 67.5], // abordagem
  ["whoosh", 70.9, -1],
  ["pop", 71.1], ["pop", 72.95], ["pop", 77.3],
  ["whoosh", 82.0, -1], // chamada final
  ["clique", 83.7, -1], // salvar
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

export const Reel: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: COR.fundo, fontFamily: FONTE_TEXTO }}>
      <Efeitos />
      <Fala />
      <Painel>
        {EXEMPLOS.map((x) => (
          <Sequence key={x.src} from={q(x.ini)} durationInFrames={q(x.fim) - q(x.ini)} layout="none">
            <Exemplo {...x} />
          </Sequence>
        ))}
        <Selo ini={11.5} fim={14.05} topo={640} cima="Réplica guardada" baixo="Case ou bolsa fechada" cor={COR.oliva300} />
        <Selo ini={14.1} fim={16.4} topo={640} cima="No carro" baixo="No porta-malas" cor={COR.oliva300} />
        <Quadro ini={16.45} fim={21.95} titulo="Levar..." tom={VERMELHO} />
        <Lista proibido itens={[[17.7, "À mostra"], [18.44, "Na cintura"], [19.4, "No banco do carro"], [20.35, "Na mão pela rua"]]} ate={21.95} topo={508} />
        <Quadro ini={23.0} fim={28.35} titulo="No transporte" />
        <Lista itens={[[23.92, "Sem BBs"], [24.55, "Sem magazine"], [25.6, "Bateria desconectada"], [26.85, "Gás desconectado"]]} ate={28.35} topo={508} />
        <Selo ini={34.3} fim={36.35} topo={640} cima="Ponta laranja ou vermelha" baixo="Bem visível" cor={COR.oliva300} />
        <Lista proibido itens={[[38.62, "Tirar"], [38.9, "Pintar"], [39.35, "Esconder"]]} ate={41.35} topo={590} />
        <Lista itens={[[42.7, "Nota fiscal"], [43.4, "Documento com foto"]]} ate={45.65} topo={660} />
        <Selo ini={45.7} fim={48.15} topo={650} cima="A nota ajuda a comprovar" baixo="Origem lícita" cor={COR.latao} />
        <Selo ini={54.6} fim={57.05} topo={650} cima="Tirar da case" baixo="Dentro do campo" cor={COR.oliva300} />
        <Selo ini={57.1} fim={59.65} topo={650} cima="Siga as regras do local" baixo="Com segurança" cor={COR.oliva300} />
        <Quadro ini={59.7} fim={67.6} titulo="Exibir a réplica..." tom={VERMELHO} />
        <Lista proibido itens={[[61.95, "Na rua"], [62.55, "No posto"], [63.35, "Na lanchonete"], [65.7, "Estacionamento aberto"]]} ate={67.6} topo={508} />
        <Quadro ini={70.9} fim={81.95} titulo="Numa abordagem policial" />
        <Lista proibido itens={[[71.1, "Não toque na réplica"]]} ate={81.95} topo={520} />
        <Lista itens={[[72.95, "Avise com calma"], [77.3, "Siga as orientações"]]} ate={81.95} topo={602} />
        <Final />
      </Painel>
      <Contador />
      <Veredito />
      <Selo ini={6.4} fim={8.7} topo={1030} cima="O que pode" baixo="E o que não pode" cor={COR.latao} />
      <Selo ini={29.6} fim={31.75} topo={1030} cima="Sob hipótese alguma" baixo="Pronta pra disparar" cor={VERMELHO} />
      <Selo ini={49.45} fim={52.7} topo={1030} cima="Nota fiscal não libera" baixo="Andar à mostra" cor={VERMELHO} />
      <Selo ini={67.5} fim={70.85} topo={1030} cima="Atenção" baixo="Abordagem policial" cor={COR.latao} />
      <Legendas />
      <Clarao />
      {f < q(FIM_CAPA) ? <Capa /> : null}
    </AbsoluteFill>
  );
};
