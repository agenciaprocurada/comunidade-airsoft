/**
 * Renderiza o vídeo da AEG ligando narração e trilha só se os arquivos existem.
 * Roda: npm run aeg:render
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const narr = path.join(RAIZ, "src/aeg/narracao.json");
const props = {
  musica: fs.existsSync(path.join(RAIZ, "public/aeg/musica.mp3")),
  video3d: fs.existsSync(path.join(RAIZ, "public/aeg/aeg-3d.mp4")),
  narracao: fs.existsSync(narr) && Object.keys(JSON.parse(fs.readFileSync(narr, "utf8"))).length > 0,
};
console.log("props:", props);
fs.mkdirSync(path.join(RAIZ, "out"), { recursive: true });
fs.writeFileSync(path.join(RAIZ, "out/props-aeg.json"), JSON.stringify(props));
const r = spawnSync(
  "npx",
  ["remotion", "render", "VideoAeg", "out/como-funciona-uma-aeg-1080x1920.mp4", "--props=out/props-aeg.json", "--gl=angle", ...process.argv.slice(2)],
  { cwd: RAIZ, stdio: "inherit", shell: true },
);
process.exit(r.status ?? 1);
