import type { APIContext } from "astro";
import { PDFDocument } from "pdf-lib";
import { gerarPdfTermoAssinado, type DadosTermoAssinado } from "../../../lib/termo-pdf";

export const prerender = false;

/**
 * Termo(s) assinado(s) para imprimir, dentro da gestão (link + senha).
 *
 *   /gestao/<token>/termo.pdf?id=<inscrito>  → o termo daquele inscrito
 *   /gestao/<token>/termo.pdf                → todos juntos, um termo por vez
 *
 * A sessão vem do cookie da gestão; o banco (gestao_termos) confere e só
 * devolve termos do evento dessa sessão. Abre no navegador (inline) para
 * o botão de imprimir do próprio leitor de PDF.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const limpo = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40);

export async function GET(contexto: APIContext) {
  const token = (contexto.params.token ?? "").toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(token)) return new Response("Não encontrado", { status: 404 });

  const sessao = contexto.cookies.get("gestao_sessao")?.value ?? "";
  if (!sessao) return new Response("Entre na gestão com a senha primeiro.", { status: 401 });

  const id = contexto.url.searchParams.get("id");
  if (id !== null && !UUID.test(id)) return new Response("Pedido inválido", { status: 400 });

  const { data, error } = await contexto.locals.supabase.rpc("gestao_termos", {
    p_sessao: sessao,
    p_inscrito: id,
  });
  if (error) return new Response("Não foi possível gerar o termo.", { status: 500 });
  if (data === null) return new Response("Sessão expirada. Entre de novo na gestão.", { status: 401 });

  const termos = data as Array<DadosTermoAssinado & { inscrito_nome: string }>;
  if (termos.length === 0) {
    return new Response(id ? "Esse inscrito ainda não tem termo assinado ligado." : "Nenhum termo assinado ligado a inscritos.", {
      status: 404,
    });
  }

  let pdf: Uint8Array;
  if (termos.length === 1) {
    pdf = await gerarPdfTermoAssinado(termos[0]);
  } else {
    const junto = await PDFDocument.create();
    junto.setTitle(`Termos assinados — ${termos[0].evento.nome}`);
    junto.setAuthor("Comunidade Airsoft");
    for (const t of termos) {
      const parte = await PDFDocument.load(await gerarPdfTermoAssinado(t));
      for (const p of await junto.copyPages(parte, parte.getPageIndices())) junto.addPage(p);
    }
    pdf = await junto.save();
  }

  const arquivo =
    termos.length === 1
      ? `termo-assinado-${limpo(termos[0].evento.nome)}-${limpo(termos[0].assinatura.nome)}.pdf`
      : `termos-assinados-${limpo(termos[0].evento.nome)}.pdf`;

  return new Response(Buffer.from(pdf), {
    headers: {
      "content-type": "application/pdf",
      "content-disposition": `inline; filename="${arquivo}"`,
      "cache-control": "no-store",
    },
  });
}
