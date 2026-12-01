import { ROTULO_LOJA, formatarPreco, type Oferta } from "./achados.ts";

/** Prepara o texto; a URL afiliada sai exatamente como foi cadastrada. */
export function gerarTextoCompartilhamento(
  nome: string,
  oferta: Pick<Oferta, "loja" | "url" | "preco">,
): string {
  const titulo = nome.replace(/[\s\x00-\x1f\x7f]+/g, " ").trim();
  const preco = typeof oferta.preco === "number" && Number.isFinite(oferta.preco) && oferta.preco > 0
    ? formatarPreco(oferta.preco) : null;

  return [
    "Encontrei este achado na Comunidade AIRSOFT!",
    "",
    titulo,
    ...(preco ? [`Preço visto: ${preco}`] : []),
    "",
    `Link de afiliado (${ROTULO_LOJA[oferta.loja]}):`,
    oferta.url,
    "",
    "Mais achados: https://www.comunidadeairsoft.com.br/achados",
  ].join("\n");
}

/** Apenas monta o endereço de compartilhamento, sem abrir ou enviar nada. */
export function linkWhatsApp(texto: string): string {
  return "https://wa.me/?text=" + encodeURIComponent(texto);
}
