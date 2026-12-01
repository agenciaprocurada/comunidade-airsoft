/**
 * Exporta a linha do tempo do vídeo da AEG (estado das peças + câmera, quadro
 * a quadro) para out/aeg-timeline.json. É o que o Blender lê para animar.
 *
 * Roda: npm run aeg:timeline
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const saidaJs = path.join(RAIZ, "out/aeg-timeline-bundle.mjs");

await build({
  entryPoints: [path.join(RAIZ, "scripts/aeg-timeline-entrada.ts")],
  bundle: true,
  format: "esm",
  platform: "node",
  outfile: saidaJs,
  loader: { ".json": "json" },
  logLevel: "error",
});

const { linhaDoTempo } = await import(pathToFileURL(saidaJs).href);
const dados = linhaDoTempo();
fs.writeFileSync(path.join(RAIZ, "out/aeg-timeline.json"), JSON.stringify(dados));
console.log(`ok: ${dados.frames} quadros, ${(dados.frames / dados.fps).toFixed(1)} s -> out/aeg-timeline.json`);
