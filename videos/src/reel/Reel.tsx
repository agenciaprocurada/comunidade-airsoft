/**
 * Reel "3 coisas inofensivas antes de entrar no airsoft".
 * Fala gravada (sem as pausas) + gancho, zooms, exemplos e legendas.
 * Exemplos e animações grandes entram em TELA DIVIDIDA: em cima o conteúdo,
 * embaixo quem fala — a pessoa nunca sai do vídeo.
 *
 * TODOS os tempos deste arquivo são em segundos da GRAVAÇÃO ORIGINAL. Os
 * trechos mantidos estão em cortes.json (quadros); a conversão é automática.
 *
 * Área segura do Reels (1080x1920): texto entre x 55..1005 e y 225..1690, e
 * abaixo de y 1170 não passa de x 905 (botões do Instagram).
 *
 * A mídia (fala.mp4, imagens) fica fora do repositório: renderizar com
 * --public-dir apontando para a pasta com os arquivos.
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
const DIVIDIDA: [number, number][] = [[0, 7.04], [14.25, 16.68], [17.95, 25.85], [30.35, 33.2], [43.2, 52.0], [59.45, 99]];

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
  [7.04, 1.0, 1.05],
  [9.2, 1.18, 1.22],
  [12.5, 1.02, 1.07],
  [16.7, 1.25, 1.29],
  [23.2, 1.07, 1.14],
  [25.88, 1.0, 1.06],
  [28.8, 1.2, 1.25],
  [33.2, 1.12, 1.17],
  [36.5, 1.32, 1.37],
  [38.9, 1.02, 1.08],
  [42.25, 1.18, 1.2],
  [52.0, 1.17, 1.21],
  [54.2, 1.0, 1.05],
  [56.25, 1.14, 1.18],
  [59.35, 1.03, 1.1],
  [62.2, 1.1, 1.1],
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
  { src: "loja.jpg", foco: "50% 30%", ini: 14.25, fim: 16.9, mov: { de: [1.06, 0, 0], ate: [1.2, 25, 10] } },
  { src: "aluguel.jpg", foco: "50% 36%", ini: 17.95, fim: 20.75, mov: { de: [1.18, -35, 0], ate: [1.06, 10, 0] } },
  { src: "jogo.jpg", foco: "50% 34%", ini: 20.75, fim: 26.2, mov: { de: [1.05, 0, 20], ate: [1.2, -20, -10] } },
  { src: "game.jpg", foco: "50% 30%", ini: 30.35, fim: 33.5, mov: { de: [1.22, 45, 0], ate: [1.08, -25, 0] } },
  { src: "oculos.jpg", foco: "50% 36%", ini: 48.4, fim: 52.3, mov: { de: [1.04, 0, 0], ate: [1.2, 0, 30] } },
];

/* ------------------------------ gancho ------------------------------ */

const Gancho: React.FC = () => {
  const f = useCurrentFrame();
  const t = segDe(f);
  // O quadro 0 já mostra o título inteiro (vira a capa do Reels).
  const soco = interpolate(f, [0, 9], [1.06, 1], { ...preso, easing: (x) => 1 - Math.pow(1 - x, 3) });
  const batida = t >= 5.29 && t < 5.9 ? Math.sin((t - 5.29) * 55) * 12 * (1 - (t - 5.29) / 0.61) : 0;
  const pulso = t >= 5.29 ? interpolate(t, [5.29, 5.42, 5.75], [0, 0.03, 0], preso) : 0;
  const brilho = interpolate(((f / FPS) % 2.2) / 2.2, [0, 1], [-60, 160]);
  return (
    <AbsoluteFill style={{ background: COR.fundo, overflow: "hidden" }}>
      <Img src={staticFile("titulo-largo.jpg")} style={{ position: "absolute", width: "100%", height: "100%", objectFit: "cover", filter: "blur(40px) brightness(.28)", transform: "scale(1.2)" }} />
      <Img
        src={staticFile("titulo-largo.jpg")}
        style={{
          position: "absolute",
          left: 40,
          top: 200,
          width: 1000,
          height: 750,
          transform: `translateX(${batida}px) scale(${soco + pulso})`,
          WebkitMaskImage: "linear-gradient(180deg, transparent 0, #000 3%, #000 100%)",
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

const CORTES = [7.04, 12.6, 14.25, 17.95, 25.88, 30.35, 38.9, 48.4, 59.45];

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
    <div style={{ position: "absolute", left: 90, width: 815, top: 900, opacity: sai, display: "flex", flexDirection: "column", alignItems: "center" }}>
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
  const n = t >= 38.9 ? 3 : t >= 25.9 ? 2 : 1;
  if (t < 12.5 || t > 54.2) return null;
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

const Passos: React.FC = () => {
  const t = useSeg();
  const itens: [number, string][] = [[19.4, "Jogue com aluguel"], [21.65, "Descubra seu estilo"], [23.4, "Depois compre a sua"]];
  const { fps } = useVideoConfig();
  const f = useCurrentFrame();
  if (t < 19.4 || t > 25.85) return null;
  return (
    <div style={{ position: "absolute", left: 120, width: 760, top: 340 }}>
      {itens.map(([ini, txt], i) => {
        const e = spring({ frame: f - q(ini), fps, config: { damping: 14, stiffness: 170 } });
        return t >= ini ? (
          <div key={txt} style={{ transform: `translateX(${(1 - e) * -700}px)`, display: "flex", alignItems: "center", gap: 20, background: "rgba(11,13,9,.92)", borderLeft: `10px solid ${COR.oliva300}`, padding: "10px 24px 12px", marginBottom: 14 }}>
            <div style={{ width: 62, height: 62, background: COR.oliva300, display: "flex", alignItems: "center", justifyContent: "center" }}><Check /></div>
            <span style={{ fontFamily: FONTE_DISPLAY, fontWeight: 700, fontSize: 56, color: COR.tinta, textTransform: "uppercase" }}>{i + 1}. {txt}</span>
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

const Barra: React.FC<{ ini: number; rotulo: string; valor: string; apareceValor: number; largura: number; dura: number; cor: string }> = ({ ini, rotulo, valor, apareceValor, largura, dura, cor }) => {
  const t = useSeg();
  const e = useEntrada(apareceValor, 260);
  const w = interpolate(t, [ini, ini + dura], [0, largura], preso);
  return (
    <div style={{ marginBottom: 40, opacity: interpolate(t, [ini - 0.15, ini], [0, 1], preso) }}>
      <div style={{ fontFamily: FONTE_DISPLAY, fontWeight: 600, fontSize: 52, color: COR.tinta, textTransform: "uppercase" }}>{rotulo}</div>
      <div style={{ height: 52, background: COR.papel2, border: `2px solid ${COR.bordaForte}`, marginTop: 8 }}>
        <div style={{ height: "100%", width: w, background: cor }} />
      </div>
      <div style={{ height: 104, fontFamily: FONTE_DISPLAY, fontWeight: 700, fontSize: 92, color: cor, textTransform: "uppercase", transformOrigin: "left center", transform: `scale(${Math.max(0, e)})` }}>{valor}</div>
    </div>
  );
};

const Comparacao: React.FC = () => {
  const t = useSeg();
  if (t < 43.15 || t >= 48.4) return null;
  const o = interpolate(t, [43.2, 43.45], [0, 1], preso);
  return (
    <AbsoluteFill style={{ background: COR.papel, opacity: o }}>
      <div style={{ position: "absolute", left: 150, width: 750, top: 340 }}>
        <Barra ini={43.45} dura={2.3} largura={744} rotulo="Pesquisando a réplica" valor="Semanas" apareceValor={45.2} cor={COR.oliva300} />
        <Barra ini={46.35} dura={0.6} largura={70} rotulo="Escolhendo os óculos" valor="5 minutos" apareceValor={47.17} cor={COR.alerta} />
      </div>
    </AbsoluteFill>
  );
};

const Comentario: React.FC = () => {
  const t = useSeg();
  const e = useEntrada(57.42);
  if (t < 57.42 || t > 59.4) return null;
  const sobe = Math.sin(t * 11) * 16;
  return (
    <div style={{ position: "absolute", left: 150, width: 750, top: 960, textAlign: "center", transform: `scale(${Math.max(0, e)})` }}>
      <div style={{ display: "inline-block", background: COR.tinta, borderRadius: 34, padding: "18px 44px 24px", fontFamily: FONTE_DISPLAY, fontWeight: 700, fontSize: 72, color: COR.fundo, textTransform: "uppercase" }}>
        Comenta aqui
      </div>
      <svg width="110" height="110" viewBox="0 0 24 24" fill="none" stroke={COR.latao} strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" style={{ display: "block", margin: "6px auto 0", transform: `translateY(${sobe}px)`, filter: "drop-shadow(0 4px 8px rgba(0,0,0,.8))" }}><path d="M12 3v17M5 13l7 7 7-7" /></svg>
    </div>
  );
};

const Final: React.FC = () => {
  const t = useSeg();
  const e = useEntrada(59.5);
  const e2 = useEntrada(59.75);
  const botao = useEntrada(60.05);
  if (t < 59.4) return null;
  const clicou = t >= 61.0;
  const aperto = interpolate(t, [60.88, 61.0, 61.18], [1, 0.9, 1], preso);
  return (
    <AbsoluteFill style={{ background: COR.fundo }}>
      <AbsoluteFill style={{ backgroundImage: `linear-gradient(${COR.borda} 2px, transparent 2px), linear-gradient(90deg, ${COR.borda} 2px, transparent 2px)`, backgroundSize: "90px 90px", opacity: 0.35, transform: `scale(${1 + Math.max(0, t - 59.4) * 0.03})` }} />
      <div style={{ position: "absolute", left: 90, width: 900, top: 262, textAlign: "center" }}>
        <Img src={staticFile("logo.webp")} style={{ width: 560, filter: "brightness(0) invert(1)", transform: `scale(${0.7 + 0.3 * e})` }} />
        <div style={{ marginTop: 36, fontFamily: FONTE_DISPLAY, fontWeight: 700, fontSize: 72, color: COR.tinta, textTransform: "uppercase", lineHeight: 1.05, opacity: Math.min(1, e2) }}>
          Comece do <span style={{ color: COR.oliva300 }}>jeito certo</span>
        </div>
        <div style={{ marginTop: 36, display: "inline-block", transform: `scale(${Math.max(0, botao) * aperto})`, background: clicou ? COR.fundo : COR.oliva300, border: `5px solid ${COR.oliva300}`, padding: "6px 60px 14px", fontFamily: FONTE_DISPLAY, fontWeight: 700, fontSize: 68, color: clicou ? COR.oliva300 : COR.fundo, textTransform: "uppercase" }}>
          {clicou ? "Seguindo ✓" : "+ Seguir"}
        </div>
        <div style={{ marginTop: 24, fontFamily: FONTE_DADO, fontSize: 34, color: COR.latao }}>comunidadeairsoft.com.br</div>
      </div>
    </AbsoluteFill>
  );
};

/* ------------------------------ legendas ------------------------------ */

type Palavra = { t: string; i: number; f: number };

const DESTAQUE = /^(airsoft|réplica|aluguel|estilo|aparência|combine|proteção|óculos|olhos|boca|importante|semanas|cinco|comenta|segue)\W*$/i;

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
  if (t < 7.04) return null;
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
  ["impacto", 5.29], // "estragar"
  ["whoosh", 7.04, -3], // sai o título
  ["impacto", 12.6], // coisa nº 1
  ["whoosh", 14.25, -1], // loja
  ["pop", 16.75], // "não precisa"
  ["whoosh", 17.95, -1], // aluguel
  ["pop", 19.4], // passo 1
  ["pop", 21.65], // passo 2
  ["pop", 23.4], // passo 3
  ["impacto", 25.9], // coisa nº 2
  ["whoosh", 30.35, -1], // filme / game
  ["pop", 34.15], // "ideal pra você"
  ["impacto", 38.95], // coisa nº 3
  ["whoosh", 43.2, -1], // comparação
  ["pop", 47.17], // "5 minutos"
  ["whoosh", 48.4, -1], // óculos
  ["pop", 50.4], // prioridade nº 1
  ["pop", 57.42], // comenta aqui
  ["whoosh", 59.45, -1], // chamada final
  ["clique", 61.0, -1], // seguir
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
      <Comparacao />
      <Passos />
      <Final />
      <Sequence durationInFrames={q(7.04) + 6} layout="none">
        <Gancho />
      </Sequence>
    </Painel>
    <Contador />
    <CartaoCoisa ini={12.55} fim={14.2} n={1} linhas={["Comprar réplica", "antes de jogar"]} />
    <CartaoCoisa ini={25.9} fim={28.75} n={2} linhas={["Escolher só pela", "aparência"]} />
    <CartaoCoisa ini={38.95} fim={42.2} n={3} linhas={["Deixar a proteção", "por último"]} />
    <Selo ini={16.75} fim={17.95} topo={1020} cima="Antes de jogar?" baixo="Não precisa!" />
    <Selo ini={34.15} fim={36.45} topo={1030} cima="Bonita nem sempre é" baixo="Ideal pra você" />
    <Selo ini={36.6} fim={38.85} topo={1040} cima="Presta bem" baixo="Atenção nisso" cor={COR.latao} />
    <Selo ini={50.4} fim={52.0} topo={690} cima="Prioridade nº 1" baixo="Olhos e boca" cor={COR.latao} />
    <Comentario />
    <Legendas />
    <Clarao />
  </AbsoluteFill>
);
