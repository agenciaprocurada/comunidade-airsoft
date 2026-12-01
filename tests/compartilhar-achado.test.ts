import assert from "node:assert/strict";
import test from "node:test";
import { gerarTextoCompartilhamento, linkWhatsApp } from "../src/lib/compartilhar-achado.ts";
import { ROTULO_LOJA, type Oferta } from "../src/lib/achados.ts";

test("texto identifica a comunidade, normaliza o nome e informa preço visto e afiliação", () => {
  const texto = gerarTextoCompartilhamento("  Rifle\n\tNeptune\u0000 – Edição especial  ", {
    loja: "mercadolivre", url: "https://meli.la/Exemplo123", preco: 1234.56,
  });
  assert.equal(texto, "Encontrei este achado na Comunidade AIRSOFT!\n\n" +
    "Rifle Neptune – Edição especial\nPreço visto: R$\u00a01.234,56\n\n" +
    "Link de afiliado (Mercado Livre):\nhttps://meli.la/Exemplo123\n\n" +
    "Mais achados: https://www.comunidadeairsoft.com.br/achados");
});

test("preço ausente, zero ou não finito omite a linha inteira sem deixar parágrafo extra", () => {
  for (const preco of [null, 0, -1, NaN, Infinity, -Infinity]) {
    const texto = gerarTextoCompartilhamento("Óculos de proteção", {
      loja: "shopee", url: "https://s.shopee.com.br/Exemplo", preco,
    });
    assert.equal(texto.includes("Preço visto:"), false);
    assert.ok(texto.includes("Óculos de proteção\n\nLink de afiliado (Shopee):"));
    assert.equal(texto.includes("\n\n\n"), false);
  }
});

test("preserva links curtos, tokens, parâmetros repetidos e fragmentos em todas as lojas", () => {
  const ofertas: Array<Pick<Oferta, "loja" | "url" | "preco">> = [
    { loja: "mercadolivre", preco: null, url: "https://meli.la/ExemploABC?ref=a%2Fb%2BC&ref=segundo&matt_word=canal&matt_tool=42#variation=123&cor=Azul" },
    { loja: "shopee", preco: null, url: "https://s.shopee.com.br/ExemploABC?x=a+b&af_sub_siteid=canal&sig=%2B%2F%3D#oferta" },
    { loja: "amazon", preco: null, url: "https://www.amazon.com.br/dp/B012345678?tag=airsoft-20&ascsubtag=a%26b&linkCode=ll1#detalhes" },
    { loja: "aliexpress", preco: null, url: "https://s.click.aliexpress.com/e/_Exemplo?aff_fcid=a-b&aff_fsk=_Exemplo&dp=árvore#cor=azul" },
    { loja: "outra", preco: null, url: "https://loja.example/produto?token=a%2Fb%3D&x=1&x=2#tamanho=M" },
  ];
  for (const oferta of ofertas) {
    const texto = gerarTextoCompartilhamento("Produto com link cadastrado", oferta);
    const rotulo = `Link de afiliado (${ROTULO_LOJA[oferta.loja]}):\n`;
    assert.equal(texto.split(rotulo)[1].split("\n\nMais achados:")[0], oferta.url);
    assert.equal(texto.includes("utm_"), false);
  }
});

test("link do WhatsApp transporta texto Unicode e URL afiliada integral em um único parâmetro", () => {
  const texto = gerarTextoCompartilhamento("Óculos & máscara #1 🥽", {
    loja: "mercadolivre", url: "https://meli.la/Exemplo?token=a%2Bb&ref=canal#cor=preta", preco: 49.9,
  });
  const destino = new URL(linkWhatsApp(texto));
  assert.equal(destino.origin, "https://wa.me");
  assert.equal(destino.pathname, "/");
  assert.equal(destino.hash, "");
  assert.equal(destino.searchParams.size, 1);
  assert.equal(destino.searchParams.get("text"), texto);
  assert.equal(linkWhatsApp(""), "https://wa.me/?text=");
});
