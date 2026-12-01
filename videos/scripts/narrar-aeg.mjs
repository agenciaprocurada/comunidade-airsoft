/**
 * Gera a narração do vídeo da AEG com a ElevenLabs.
 *
 * Lê o roteiro de src/aeg/dados.ts, gera um MP3 por trecho em
 * public/aeg/narracao/ e grava src/aeg/narracao.json com a duração real e
 * o tempo de cada palavra (usado na legenda e para sincronizar a animação).
 *
 * Precisa de, no arquivo videos/.env (NÃO versionado):
 *   ELEVENLABS_API_KEY=...
 *   ELEVENLABS_VOICE_ID=...   (escolha uma voz em português na biblioteca)
 *
 * Roda: npm run aeg:narrar
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

if (fs.existsSync(path.join(RAIZ, ".env"))) {
  for (const l of fs.readFileSync(path.join(RAIZ, ".env"), "utf8").split(/\r?\n/)) {
    const m = l.match(/^\s*([A-Z_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
const CHAVE = process.env.ELEVENLABS_API_KEY;
const VOZ = process.env.ELEVENLABS_VOICE_ID;
if (!CHAVE || !VOZ) {
  console.error("Faltam ELEVENLABS_API_KEY e/ou ELEVENLABS_VOICE_ID em videos/.env");
  process.exit(1);
}

// Extrai {id, texto} do roteiro sem precisar compilar o TypeScript.
const fonte = fs.readFileSync(path.join(RAIZ, "src/aeg/dados.ts"), "utf8");
const bloco = fonte.slice(fonte.indexOf("export const ROTEIRO"), fonte.indexOf("] as const"));
const itens = [...bloco.matchAll(/id:\s*"([^"]+)",\s*texto:\s*"([^"]+)"/g)].map((m) => ({
  id: m[1],
  texto: m[2],
}));

const pasta = path.join(RAIZ, "public/aeg/narracao");
fs.mkdirSync(pasta, { recursive: true });
const saida = {};

for (const { id, texto } of itens) {
  process.stdout.write(`${id}... `);
  const r = await fetch(
    `https://api.elevenlabs.io/v1/text-to-speech/${VOZ}/with-timestamps?output_format=mp3_44100_128`,
    {
      method: "POST",
      headers: { "xi-api-key": CHAVE, "Content-Type": "application/json" },
      body: JSON.stringify({
        text: texto,
        model_id: "eleven_multilingual_v2",
        language_code: "pt",
        voice_settings: { stability: 0.4, similarity_boost: 0.8, style: 0.35, use_speaker_boost: true },
      }),
    },
  );
  if (!r.ok) {
    console.error(`\nErro ${r.status}: ${await r.text()}`);
    process.exit(1);
  }
  const j = await r.json();
  fs.writeFileSync(path.join(pasta, `${id}.mp3`), Buffer.from(j.audio_base64, "base64"));

  // Junta os caracteres em palavras, com início/fim de cada uma.
  const a = j.alignment;
  const palavras = [];
  let atual = null;
  a.characters.forEach((c, i) => {
    if (/\s/.test(c)) {
      if (atual) palavras.push(atual);
      atual = null;
      return;
    }
    if (!atual) atual = { p: "", ini: a.character_start_times_seconds[i], fim: 0 };
    atual.p += c;
    atual.fim = a.character_end_times_seconds[i];
  });
  if (atual) palavras.push(atual);

  const duracao = a.character_end_times_seconds[a.character_end_times_seconds.length - 1] + 0.15;
  saida[id] = { arquivo: `aeg/narracao/${id}.mp3`, duracao: +duracao.toFixed(3), palavras };
  console.log(`${duracao.toFixed(1)} s`);
}

fs.writeFileSync(path.join(RAIZ, "src/aeg/narracao.json"), JSON.stringify(saida, null, 2) + "\n");
console.log("ok -> src/aeg/narracao.json");
