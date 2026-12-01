/**
 * Renderiza a cena 3D no Blender (sequência de PNG) e junta em
 * public/aeg/aeg-3d.mp4 com o ffmpeg do Remotion.
 *
 * Variáveis: BLENDER (caminho do blender.exe), ESCALA (1 = 1080x1920),
 * AMOSTRAS (qualidade do Eevee, padrão 24).
 * Roda: npm run aeg:blender
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const BLENDER = process.env.BLENDER || "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe";
const ESCALA = process.env.ESCALA || "1.0";
const AMOSTRAS = process.env.AMOSTRAS || "24";
const quadros = path.join(RAIZ, "out/aeg-frames");

fs.rmSync(quadros, { recursive: true, force: true });
let r = spawnSync(BLENDER, ["-b", "-P", "blender/aeg.py", "--", "anim", "out/aeg-frames", ESCALA, AMOSTRAS], {
  cwd: RAIZ,
  stdio: "inherit",
});
if (r.status !== 0) process.exit(r.status ?? 1);

fs.mkdirSync(path.join(RAIZ, "public/aeg"), { recursive: true });
r = spawnSync(
  "npx",
  ["remotion", "ffmpeg", "-y", "-framerate", "30", "-i", "out/aeg-frames/q_%04d.png", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "14", "public/aeg/aeg-3d.mp4"],
  { cwd: RAIZ, stdio: "inherit", shell: true },
);
process.exit(r.status ?? 1);
