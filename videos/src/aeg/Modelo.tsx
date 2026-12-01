/**
 * A AEG (tipo M4) em corte "raio-X": a carcaça é um vidro fantasma com
 * contorno fino, e por dentro as peças são de metal de verdade (aço,
 * latão, cobre), com engrenagens dentadas e cremalheira que se encaixam.
 *
 * Eixos: o cano aponta para +X, "para cima" é +Y, a câmera olha de +Z.
 * Unidade ~1,75 cm (a BB de 6 mm tem raio 0,17).
 *
 * Coreografia do gearbox (vista lateral, V2):
 *   motor → pinhão → engrenagem cônica (bevel) → engrenagem reta (spur)
 *   → setor dentado → cremalheira do pistão. O setor só tem dentes em
 *   1,6 rad: quando eles acabam, o pistão é solto e a mola dispara.
 */

import React, { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useThree } from "@react-three/fiber";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { COR } from "../tema";
import { EIXO_Y, Estado, PISTAO_COMP, SETOR_C, SETOR_R } from "./estado";

const HUD = "#d9e04f";
const ACO = "#c4c9cf";
const LATAO = "#d1a13c";
const COBRE = "#c7703a";
const POLIMERO = "#1b1e1a";

/** Iluminação de estúdio: sem reflexo, metal fica chapado e feio. */
export const Ambiente: React.FC = () => {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.9;
    return () => {
      scene.environment = null;
      env.dispose();
      pm.dispose();
    };
  }, [gl, scene]);
  return null;
};

/* ------------------------------ utilidades ------------------------------ */

const Contorno: React.FC<{ geo: THREE.BufferGeometry; cor?: string; op?: number; ang?: number }> = ({
  geo,
  cor = COR.oliva300,
  op = 0.5,
  ang = 28,
}) => {
  const ar = useMemo(() => new THREE.EdgesGeometry(geo, ang), [geo, ang]);
  useEffect(() => () => ar.dispose(), [ar]);
  return (
    <lineSegments geometry={ar}>
      <lineBasicMaterial color={cor} transparent opacity={op} />
    </lineSegments>
  );
};

/** Vidro fantasma da carcaça. */
const Fantasma: React.FC<{ geo: THREE.BufferGeometry; op?: number }> = ({ geo, op = 0.075 }) => (
  <group>
    <mesh geometry={geo} renderOrder={5}>
      <meshPhysicalMaterial
        color="#8fb0a0"
        transparent
        opacity={op}
        roughness={0.15}
        metalness={0.2}
        clearcoat={1}
        side={THREE.DoubleSide}
        depthWrite={false}
      />
    </mesh>
    <Contorno geo={geo} cor="#9fd9b4" op={0.42} />
  </group>
);

function perfil(pts: [number, number][], esp: number, bisel = 0.08) {
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, {
    depth: esp,
    bevelEnabled: bisel > 0,
    bevelSize: bisel,
    bevelThickness: bisel,
    bevelSegments: 2,
  });
  g.translate(0, 0, -esp / 2);
  return g;
}

const Perfil: React.FC<{ pts: [number, number][]; esp: number; op?: number }> = ({ pts, esp, op }) => {
  const geo = useMemo(() => perfil(pts, esp), [pts, esp]);
  useEffect(() => () => geo.dispose(), [geo]);
  return <Fantasma geo={geo} op={op} />;
};

const Material: React.FC<{
  cor: string;
  metal?: number;
  rug?: number;
  emissivo?: string;
  brilho?: number;
  opacidade?: number;
}> = ({ cor, metal = 0.9, rug = 0.28, emissivo = "#000000", brilho = 0, opacidade = 1 }) => (
  <meshStandardMaterial
    color={cor}
    metalness={metal}
    roughness={rug}
    emissive={emissivo}
    emissiveIntensity={brilho}
    transparent={opacidade < 1}
    opacity={opacidade}
    depthWrite={opacidade >= 1}
  />
);

/** Cilindro com eixo em X, de x0 a x1. */
const TuboX: React.FC<{
  x0: number;
  x1: number;
  y?: number;
  z?: number;
  r: number;
  m: React.ReactNode;
  seg?: number;
}> = ({ x0, x1, y = EIXO_Y, z = 0, r, m, seg = 40 }) => (
  <mesh position={[(x0 + x1) / 2, y, z]} rotation={[0, 0, Math.PI / 2]}>
    <cylinderGeometry args={[r, r, Math.max(0.001, x1 - x0), seg]} />
    {m}
  </mesh>
);

const Bloco: React.FC<{ p: [number, number, number]; t: [number, number, number]; m: React.ReactNode }> = ({
  p,
  t,
  m,
}) => (
  <mesh position={p}>
    <boxGeometry args={t} />
    {m}
  </mesh>
);

/* ------------------------------ engrenagens ------------------------------ */

interface OpcoesEngrenagem {
  raio: number;
  prof: number;
  passo: number;
  janela?: [number, number];
  espessura: number;
  furos?: { n: number; r: number; raio: number };
  eixo: number;
}

/**
 * Engrenagem a partir de uma função polar r(ângulo). Com `janela`, os
 * dentes existem só nesse trecho (setor dentado).
 */
function geoEngrenagem(o: OpcoesEngrenagem) {
  const { raio, prof, passo, janela, espessura, furos, eixo } = o;
  const raiz = raio - prof;
  const N = 1000;
  const base = janela ? janela[1] : 0;
  const s = new THREE.Shape();
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    let r = raiz;
    if (!janela || (a >= janela[0] - 1e-6 && a <= janela[1] + 1e-6)) {
      const u = ((((base - a) / passo) % 1) + 1) % 1;
      const f = u < 0.2 ? u / 0.2 : u < 0.5 ? 1 : u < 0.7 ? 1 - (u - 0.5) / 0.2 : 0;
      r = raiz + prof * f;
    }
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  const furo = new THREE.Path();
  furo.absarc(0, 0, eixo, 0, Math.PI * 2, true);
  s.holes.push(furo);
  if (furos) {
    for (let k = 0; k < furos.n; k++) {
      const a = (k / furos.n) * Math.PI * 2;
      const h = new THREE.Path();
      h.absarc(Math.cos(a) * furos.raio, Math.sin(a) * furos.raio, furos.r, 0, Math.PI * 2, true);
      s.holes.push(h);
    }
  }
  const g = new THREE.ExtrudeGeometry(s, {
    depth: espessura,
    bevelEnabled: true,
    bevelSize: 0.018,
    bevelThickness: 0.018,
    bevelSegments: 1,
  });
  g.translate(0, 0, -espessura / 2);
  return g;
}

const Engrenagem: React.FC<{
  pos: [number, number, number];
  ang: number;
  cor?: string;
  brilho?: number;
  geoOpts: OpcoesEngrenagem;
}> = ({ pos, ang, cor = ACO, brilho = 0, geoOpts }) => {
  const chave = JSON.stringify(geoOpts);
  const geo = useMemo(() => geoEngrenagem(geoOpts), [chave]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <group position={pos} rotation={[0, 0, ang]}>
      <mesh geometry={geo}>
        <Material cor={cor} metal={1} rug={0.3} emissivo={HUD} brilho={brilho} />
      </mesh>
    </group>
  );
};

/** Cremalheira (dentes na face de baixo do pistão). */
const Cremalheira: React.FC<{ comp: number }> = ({ comp }) => {
  const geo = useMemo(() => {
    const s = new THREE.Shape();
    const passo = 0.2;
    s.moveTo(0, 0);
    s.lineTo(comp, 0);
    const n = Math.round(comp / passo);
    for (let i = n; i > 0; i--) {
      const x1 = i * passo;
      s.lineTo(x1 - passo * 0.1, -0.0);
      s.lineTo(x1 - passo * 0.3, -0.12);
      s.lineTo(x1 - passo * 0.7, -0.12);
      s.lineTo(x1 - passo * 0.9, -0.0);
    }
    s.lineTo(0, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.34, bevelEnabled: false });
    g.translate(0, 0, -0.17);
    return g;
  }, [comp]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo}>
      <Material cor={ACO} metal={1} rug={0.3} />
    </mesh>
  );
};

/* --------------------------------- mola ---------------------------------- */

const Mola: React.FC<{ x0: number; x1: number; tensao: number }> = ({ x0, x1, tensao }) => {
  const geo = useMemo(() => {
    const voltas = 12;
    const n = 260;
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= n; i++) {
      const s = i / n;
      const a = s * voltas * Math.PI * 2;
      pts.push(new THREE.Vector3(x0 + (x1 - x0) * s, EIXO_Y + Math.cos(a) * 0.44, Math.sin(a) * 0.44));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, 0.06, 8, false);
  }, [Math.round(x0 * 40), Math.round(x1 * 40)]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo}>
      <Material cor="#d7dbe0" metal={1} rug={0.18} emissivo={COR.alerta} brilho={tensao * 0.18} />
    </mesh>
  );
};

/* ---------------------------------- fios --------------------------------- */

const Fio: React.FC<{ pontos: [number, number][]; corrente: number; t: number; cor: string }> = ({
  pontos,
  corrente,
  t,
  cor,
}) => {
  const caminho = useMemo(() => {
    const c = new THREE.CurvePath<THREE.Vector3>();
    const v = pontos.map(([x, y]) => new THREE.Vector3(x, y, 0.2));
    for (let i = 0; i < v.length - 1; i++) c.add(new THREE.LineCurve3(v[i], v[i + 1]));
    return c;
  }, [pontos]);
  const tubo = useMemo(() => new THREE.TubeGeometry(caminho, 80, 0.055, 8, false), [caminho]);
  useEffect(() => () => tubo.dispose(), [tubo]);
  const pts: React.ReactNode[] = [];
  if (corrente > 0.02) {
    const N = 14;
    for (let i = 0; i < N; i++) {
      const u = ((t * 0.28 + i / N) % 1 + 1) % 1;
      pts.push(
        <mesh key={i} position={caminho.getPoint(u)} scale={corrente}>
          <sphereGeometry args={[0.1, 14, 14]} />
          <meshBasicMaterial color={HUD} />
        </mesh>,
      );
    }
  }
  return (
    <group>
      <mesh geometry={tubo}>
        <meshStandardMaterial color={cor} roughness={0.5} emissive={HUD} emissiveIntensity={corrente * 0.3} />
      </mesh>
      {pts}
    </group>
  );
};

const FIO1: [number, number][] = [
  [-5.2, 0.9],
  [-2.9, 0.9],
  [-2.9, -4.9],
  [-0.5, -4.9],
  [-0.5, -3.0],
];
const FIO2: [number, number][] = [
  [0.3, -3.0],
  [0.3, -5.3],
  [-1.35, -5.3],
  [-1.35, -4.6],
];

/* ------------------------ silhuetas "raio-X" da arma ---------------------- */

const RECEPTOR: [number, number][] = [
  [-2.7, 1.8],
  [7.6, 1.8],
  [7.6, -0.3],
  [5.0, -0.3],
  [5.0, -2.1],
  [-2.7, -2.1],
];
const EMPUNHADURA: [number, number][] = [
  [-0.1, -2.0],
  [-2.3, -2.0],
  [-3.8, -6.3],
  [-1.6, -6.3],
];
const CARREGADOR: [number, number][] = [
  [3.1, -2.0],
  [5.0, -2.0],
  [5.6, -6.5],
  [3.7, -6.7],
];
const COTA: [number, number][] = [
  [-2.7, 1.9],
  [-6.4, 2.2],
  [-12.6, 1.4],
  [-12.9, -3.0],
  [-9.8, -3.0],
  [-6.4, -0.3],
  [-2.7, -1.0],
];
const GUARDA_MATO: [number, number][] = [
  [0.0, -2.0],
  [3.2, -2.0],
  [3.2, -3.4],
  [0.2, -3.4],
  [0.2, -3.18],
  [3.0, -3.18],
  [3.0, -2.2],
  [0.0, -2.2],
];

/** A arma inteira em vidro. `op` baixo = silhueta, alto = vitrine. */
export const Carcaca: React.FC<{ op: number }> = ({ op }) => (
  <group>
    <Perfil pts={RECEPTOR} esp={1.9} op={op} />
    <Perfil pts={EMPUNHADURA} esp={1.5} op={op} />
    <Perfil pts={CARREGADOR} esp={1.3} op={op} />
    <Perfil pts={COTA} esp={1.7} op={op} />
    <Perfil pts={GUARDA_MATO} esp={0.5} op={op} />
    {/* guarda-mão (hexágono em fio) e cano */}
    <TuboX
      x0={7.6}
      x1={22}
      r={1.28}
      seg={6}
      m={<meshBasicMaterial color="#9fd9b4" wireframe transparent opacity={0.16} />}
    />
    <TuboX
      x0={7.6}
      x1={22}
      r={1.26}
      seg={6}
      m={<meshPhysicalMaterial color="#8fb0a0" transparent opacity={op} roughness={0.15} depthWrite={false} />}
    />
    <TuboX x0={22} x1={25.2} r={0.5} m={<Material cor="#2a2d29" metal={0.9} rug={0.4} />} />
  </group>
);

/* --------------------------------- modelo -------------------------------- */

export const Modelo: React.FC<{ e: Estado; t: number; opCarcaca: number }> = ({ e, t, opCarcaca }) => {
  const rearPistao = e.pistao - PISTAO_COMP;
  const theta = e.setor;
  const rotSpur = -theta * (SETOR_R / 0.58);
  const rotPinhao = theta * (SETOR_R / 0.58) * (0.9 / 0.24);
  const glow = e.motor * 0.2;

  return (
    <group>
      <Carcaca op={opCarcaca} />

      {/* ----- bateria na coronha ----- */}
      <group position={[-7.9, 0.9, 0]}>
        <Bloco
          p={[0, 0, 0]}
          t={[5.4, 1.0, 1.2]}
          m={<Material cor="#16201a" metal={0.3} rug={0.5} emissivo={HUD} brilho={e.bateria * 0.18} />}
        />
        <Bloco
          p={[0, 0, 0.62]}
          t={[4.6, 0.7, 0.02]}
          m={<Material cor="#3a7a4a" metal={0} rug={0.6} emissivo={HUD} brilho={e.bateria * 0.4} />}
        />
        <Bloco
          p={[2.75, 0, 0]}
          t={[0.2, 0.34, 0.34]}
          m={<Material cor={LATAO} metal={1} rug={0.2} emissivo={HUD} brilho={e.bateria * 0.9} />}
        />
      </group>

      <Fio pontos={FIO1} corrente={e.fio1} t={t} cor="#b02a22" />
      <Fio pontos={FIO2} corrente={e.fio2} t={t} cor="#1a1a1a" />

      {/* ----- placa de fundo opaca do gearbox ----- */}
      <Bloco p={[0, -0.3, -0.82]} t={[5.4, 3.7, 0.12]} m={<Material cor="#2b2f30" metal={0.85} rug={0.45} />} />

      {/* ----- chave (contatos) e gatilho ----- */}
      <Bloco p={[-0.5, -3.0, 0]} t={[0.3, 0.3, 0.3]} m={<Material cor={LATAO} metal={1} rug={0.2} />} />
      <Bloco p={[0.3, -3.0, 0]} t={[0.3, 0.3, 0.3]} m={<Material cor={LATAO} metal={1} rug={0.2} />} />
      <group position={[-0.5, -2.78, 0]} rotation={[0, 0, 0.5 * (1 - e.contato)]}>
        <Bloco
          p={[0.4, 0, 0]}
          t={[1.0, 0.09, 0.3]}
          m={
            <Material
              cor={e.contato > 0.9 ? HUD : ACO}
              metal={1}
              rug={0.25}
              emissivo={HUD}
              brilho={e.contato > 0.9 ? 0.9 : 0}
            />
          }
        />
      </group>
      <group position={[1.0, -2.15, 0]} rotation={[0, 0, -0.5 * e.gatilho]}>
        <Bloco p={[0, -0.6, 0]} t={[0.3, 1.25, 0.5]} m={<Material cor="#6e7478" metal={0.9} rug={0.35} />} />
        <Bloco p={[-0.05, -1.2, 0]} t={[0.5, 0.14, 0.5]} m={<Material cor="#6e7478" metal={0.9} rug={0.35} />} />
      </group>
      <Bloco
        p={[0.5 - 0.45 * e.gatilho, -2.62, 0]}
        t={[1.0, 0.07, 0.2]}
        m={<Material cor={ACO} metal={1} rug={0.3} />}
      />

      {/* ----- motor (carcaça de vidro + rotor de cobre) ----- */}
      <mesh position={[-1.35, -3.45, 0]}>
        <cylinderGeometry args={[0.66, 0.66, 2.3, 40]} />
        <meshPhysicalMaterial color="#aab4ba" transparent opacity={0.22} metalness={0.8} roughness={0.2} depthWrite={false} />
      </mesh>
      <mesh position={[-1.35, -4.65, 0]}>
        <cylinderGeometry args={[0.7, 0.7, 0.18, 40]} />
        <Material cor="#2a2d29" metal={0.8} rug={0.4} />
      </mesh>
      <group position={[-1.35, -3.45, 0]} rotation={[0, e.rotor, 0]}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <mesh key={i} position={[Math.cos((i * Math.PI) / 3) * 0.36, 0, Math.sin((i * Math.PI) / 3) * 0.36]}>
            <boxGeometry args={[0.2, 2.0, 0.2]} />
            <Material cor={COBRE} metal={1} rug={0.3} emissivo={HUD} brilho={e.motor * 0.25} />
          </mesh>
        ))}
        <mesh>
          <cylinderGeometry args={[0.12, 0.12, 2.4, 20]} />
          <Material cor={ACO} metal={1} rug={0.2} />
        </mesh>
      </group>

      {/* ----- trem de engrenagens ----- */}
      <group position={[-1.35, -2.12, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <Engrenagem
          pos={[0, 0, 0]}
          ang={rotPinhao}
          cor={LATAO}
          brilho={glow}
          geoOpts={{ raio: 0.24, prof: 0.07, passo: (Math.PI * 2) / 7, espessura: 0.3, eixo: 0.06 }}
        />
      </group>
      <Engrenagem
        pos={[-0.8, -1.1, -0.35]}
        ang={rotSpur}
        cor={LATAO}
        brilho={glow}
        geoOpts={{
          raio: 0.9,
          prof: 0.12,
          passo: (Math.PI * 2) / 30,
          espessura: 0.26,
          eixo: 0.12,
          furos: { n: 6, r: 0.13, raio: 0.52 },
        }}
      />
      <Engrenagem
        pos={[-0.8, -1.1, 0.0]}
        ang={rotSpur}
        brilho={glow}
        geoOpts={{ raio: 0.58, prof: 0.1, passo: (Math.PI * 2) / 18, espessura: 0.3, eixo: 0.12 }}
      />
      <Engrenagem
        pos={[SETOR_C, -1.1, 0]}
        ang={theta}
        cor="#d4d8dc"
        brilho={glow}
        geoOpts={{
          raio: SETOR_R,
          prof: 0.12,
          passo: 0.2,
          janela: [Math.PI / 2 - 1.6, Math.PI / 2],
          espessura: 0.34,
          eixo: 0.14,
          furos: { n: 5, r: 0.14, raio: 0.5 },
        }}
      />

      {/* ----- cilindro, pistão, mola ----- */}
      <TuboX
        x0={-0.6}
        x1={2.5}
        r={0.64}
        m={<meshPhysicalMaterial color="#cfe5e0" transparent opacity={0.16} roughness={0.08} metalness={0.1} clearcoat={1} depthWrite={false} />}
      />
      <TuboX
        x0={e.pistao - 0.38}
        x1={e.pistao}
        r={0.58}
        m={<Material cor="#e7e3d4" metal={0.1} rug={0.45} emissivo={COR.alerta} brilho={e.tensao * 0.15} />}
      />
      <group position={[rearPistao, EIXO_Y - 0.46, 0]}>
        <Bloco p={[PISTAO_COMP / 2, 0.2, 0]} t={[PISTAO_COMP, 0.5, 0.62]} m={<Material cor="#2a2d29" metal={0.3} rug={0.5} />} />
        <Cremalheira comp={PISTAO_COMP} />
      </group>
      <Mola x0={-2.35} x1={rearPistao} tensao={e.tensao} />
      <Bloco p={[-2.45, EIXO_Y, 0]} t={[0.18, 1.3, 1.0]} m={<Material cor="#6e7478" metal={0.9} rug={0.35} />} />

      {/* cabeça do cilindro, bico, câmara de hop-up */}
      <TuboX x0={2.5} x1={2.95} r={0.62} m={<Material cor={POLIMERO} metal={0.2} rug={0.5} />} />
      <TuboX x0={2.95} x1={3.7} r={0.22} m={<Material cor={LATAO} metal={1} rug={0.22} />} />
      <Bloco
        p={[4.5, EIXO_Y, 0]}
        t={[1.9, 1.1, 1.0]}
        m={<meshPhysicalMaterial color="#cfe5e0" transparent opacity={0.12} roughness={0.1} depthWrite={false} />}
      />
      <TuboX
        x0={3.8}
        x1={4.9}
        r={0.34}
        m={<Material cor={COR.alerta} metal={0} rug={0.7} opacidade={0.55} emissivo={COR.alerta} brilho={0.2} />}
      />
      <mesh position={[4.35, EIXO_Y + 0.2, 0]}>
        <sphereGeometry args={[0.13, 20, 20]} />
        <Material cor="#f0a47f" metal={0} rug={0.5} emissivo={COR.alerta} brilho={0.5} />
      </mesh>
      <mesh position={[4.6, EIXO_Y + 0.85, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.36, 0.36, 0.28, 24]} />
        <Material cor="#5d6468" metal={0.9} rug={0.4} />
      </mesh>
      {/* cano interno */}
      <TuboX x0={3.7} x1={24} r={0.3} m={<Material cor="#b9bec3" metal={1} rug={0.22} opacidade={0.4} />} />

      {/* pulso de ar */}
      {e.ar > 0 && (
        <group>
          <TuboX
            x0={2.95}
            x1={2.95 + 1.0 * Math.min(1, e.ar * 3)}
            r={0.15}
            m={<meshBasicMaterial color="#aee0ff" transparent opacity={0.65 * (1 - e.ar)} />}
          />
          <mesh position={[3.9 + e.ar * 0.8, EIXO_Y, 0]}>
            <sphereGeometry args={[0.46 * (1 - e.ar * 0.5), 24, 24]} />
            <meshBasicMaterial color="#9fd3ff" transparent opacity={0.4 * (1 - e.ar)} />
          </mesh>
        </group>
      )}

      {/* BBs do tiro automático */}
      {e.extras.map((x, k) => (
        <group key={k} position={[x, EIXO_Y, 0]} rotation={[0, 0, 14 * t]}>
          <mesh>
            <sphereGeometry args={[0.17, 24, 24]} />
            <meshStandardMaterial color="#f4efd8" roughness={0.3} emissive="#fff3c0" emissiveIntensity={0.6} />
          </mesh>
          <mesh position={[0.17, 0, 0]}>
            <sphereGeometry args={[0.05, 8, 8]} />
            <meshBasicMaterial color={COR.alerta} />
          </mesh>
        </group>
      ))}

      {/* BB */}
      {e.bbVisivel && (
        <group position={[e.bbX, EIXO_Y, 0]}>
          <group rotation={[0, 0, e.bbGiro]}>
            <mesh>
              <sphereGeometry args={[0.17, 32, 32]} />
              <meshStandardMaterial color="#f4efd8" roughness={0.3} metalness={0} emissive="#fff3c0" emissiveIntensity={0.55} />
            </mesh>
            {[
              [0.17, 0, 0],
              [0, 0.17, 0],
              [-0.17, 0, 0],
              [0, -0.17, 0],
            ].map((p, i) => (
              <mesh key={i} position={p as [number, number, number]}>
                <sphereGeometry args={[0.05, 10, 10]} />
                <meshBasicMaterial color={i % 2 ? COR.alerta : "#14170f"} />
              </mesh>
            ))}
          </group>
          {e.disparoU > 0 && e.disparoU < 1 && (
            <mesh position={[-0.9, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.03, 0.26, 1.6, 16, 1, true]} />
              <meshBasicMaterial color="#9fd3ff" transparent opacity={0.28} />
            </mesh>
          )}
        </group>
      )}
    </group>
  );
};
