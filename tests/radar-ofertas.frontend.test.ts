import assert from "node:assert/strict";
import test from "node:test";
import { erroRadar, lerAssinaturaRadar, lerEstadoRadar, prepararPedidoRadar } from "../src/lib/radar-ofertas.ts";

const token = "a".repeat(64);
const cadastro = { ok: true, estado: "ativo", token };

test("cadastro exige consentimento, produto e WhatsApp com DDD", () => {
  assert.deepEqual(prepararPedidoRadar("Neptune PDW", "(51) 99999-9999", "1.200,50", true), {
    valido: true, pedido: { acao: "assinar", produto: "Neptune PDW", whatsapp: "(51) 99999-9999", precoMaximo: "1.200,50", consentimento: true },
  });
  for (const [produto, telefone, consentimento, campo] of [["M4", "51999999999", true, "produto"], ["Neptune", "123", true, "whatsapp"], ["Neptune", "51999999999", false, "consentimento"]] as const) {
    const resultado = prepararPedidoRadar(produto, telefone, "", consentimento);
    assert.equal(resultado.valido, false);
    if (!resultado.valido) assert.equal(resultado.campo, campo);
  }
  assert.equal(prepararPedidoRadar("palavra ".repeat(13), "51999999999", "", true).valido, false);
});

test("limite opcional aceita zero e BR, sem campos extras de proprietário", () => {
  for (const preco of ["", "0", "199,90", "9999999999,99"]) assert.equal(prepararPedidoRadar("Neptune PDW", "+55 (51) 99999-9999", preco, true).valido, true);
  for (const preco of ["-1", "1e3", "10000000000,00", "1,234"]) assert.equal(prepararPedidoRadar("Neptune PDW", "51999999999", preco, true).valido, false);
  const resultado = prepararPedidoRadar("  Neptune   PDW ", "51999999999", "", true);
  if (!resultado.valido) throw new Error("Fixture inválida");
  assert.deepEqual(Object.keys(resultado.pedido).sort(), ["acao", "consentimento", "produto", "whatsapp"]);
  assert.equal(resultado.pedido.produto, "Neptune PDW");
});

test("assinatura só aceita estado ativo com token de alta entropia", () => {
  assert.deepEqual(lerAssinaturaRadar(cadastro), { token });
  for (const alteracao of [{ estado: "aguardando_confirmacao" }, { estado: ["ativo"] }, { ok: false }, { token: "x" }, { token: null }, { token: token.toUpperCase() }]) {
    assert.equal(lerAssinaturaRadar({ ...cadastro, ...alteracao }), null);
  }
});

test("ativação só é reconhecida por estado string confirmado no status", () => {
  for (const estado of ["ativo", "cancelado", "expirado", "indisponivel"]) assert.equal(lerEstadoRadar({ ok: true, estado }), estado);
  for (const valor of [null, {}, { ok: "true", estado: "ativo" }, { ok: true, estado: ["ativo"] }, { ok: true, estado: "desconhecido" }, { ok: true, estado: "aguardando_confirmacao" }]) assert.equal(lerEstadoRadar(valor), null);
  assert.match(erroRadar(429), /Aguarde/);
  assert.match(erroRadar(503), /indisponível/);
});
