import { createHash, timingSafeEqual } from "node:crypto";
import type { APIContext } from "astro";

export const prerender = false;

const REDIRECTS = new Set([301, 302, 303, 307, 308]);
const ORIGEM = /^https:\/\/oia\.promo\/ml\/[A-Za-z0-9]+$/;
const DESTINO = /^https:\/\/meli\.la\/[A-Za-z0-9]+$/;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/151.0.0.0 Safari/537.36 Katachados-LinkResolver/1.0";
const hash = (valor: string) => createHash("sha256").update(valor).digest();
const permitida = (valor: unknown, padrao: RegExp): valor is string =>
  typeof valor === "string" && valor.trim() === valor && padrao.test(valor);

function json(corpo: unknown, status = 200) {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
    },
  });
}

export async function POST({ request }: APIContext) {
  const segredo = process.env.KATACHADOS_RESOLVER_SECRET;
  if (!segredo) return json({ ok: false, error: "servico_nao_configurado" }, 503);
  const recebido = request.headers.get("x-resolver-secret") ?? "";
  if (!recebido || !timingSafeEqual(hash(segredo), hash(recebido))) {
    return json({ ok: false, error: "nao_autorizado" }, 401);
  }
  const corpo = await request.json().catch(() => null);
  const url = corpo?.url;
  if (!permitida(url, ORIGEM) || url.length > 256) return json({ ok: false, error: "url_nao_permitida" }, 400);
  try {
    const resposta = await fetch(url, {
      method: "GET", redirect: "manual", credentials: "omit", cache: "no-store",
      headers: { "user-agent": UA, accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8" },
      signal: AbortSignal.timeout(8_000),
    });
    const location = resposta.headers.get("location");
    await resposta.body?.cancel().catch(() => {});
    if (!REDIRECTS.has(resposta.status) || !permitida(location, DESTINO)) {
      return json({ ok: false, error: "redirecionamento_nao_confirmado", status: resposta.status }, 502);
    }
    return json({ ok: true, url_original: url, status: resposta.status, location });
  } catch {
    return json({ ok: false, error: "upstream_indisponivel" }, 502);
  }
}

export const ALL = () => json({ ok: false, error: "metodo_nao_permitido" }, 405);
