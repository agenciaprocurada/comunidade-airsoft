import { lerPreco } from "./achados.ts";

export type LimitePreco =
  | { valido: true; centavos: number | null }
  | { valido: false; centavos: null };

export function normalizarBusca(texto: string): string {
  return texto.normalize("NFD").replace(/\p{M}+/gu, "").toLowerCase().replace(/\s+/g, " ").trim();
}

/** Vazio não limita. Formatos monetários aceitos viram centavos inteiros exatos. */
export function parseLimitePreco(texto: string): LimitePreco {
  if (!texto.trim()) return { valido: true, centavos: null };
  const limpo = texto.trim().replace(/^R\$\s*/i, "");
  const invalido: LimitePreco = { valido: false, centavos: null };
  if (!/^(?:\d+(?:[,.]\d{1,2})?|\d{1,3}(?:\.\d{3})+(?:,\d{1,2})?)$/.test(limpo)) return invalido;
  // O parser do cadastro recusa zero; nos filtros, zero é um limite válido.
  const valor = /^0[0.,]*$/.test(limpo) ? 0 : lerPreco(limpo);
  if (valor === null || !Number.isFinite(valor)) return invalido;
  const separador = limpo.includes(",") ? "," : /\.\d{1,2}$/.test(limpo) ? "." : null;
  const [inteiros, decimais = ""] = separador ? limpo.split(separador) : [limpo];
  // Concatenar os dígitos evita arredondamento ao multiplicar reais por 100.
  const centavos = Number(inteiros.replace(/\./g, "") + decimais.padEnd(2, "0"));
  return Number.isSafeInteger(centavos) && centavos >= 0 ? { valido: true, centavos } : invalido;
}

/** O preço recebido é o destacado no card, em reais; os limites estão em centavos. */
export function correspondeAosFiltros(
  nome: string,
  precoDestacado: number | null,
  busca: string,
  minCentavos: number | null,
  maxCentavos: number | null,
): boolean {
  const normalizado = normalizarBusca(nome);
  const palavras = normalizarBusca(busca).split(" ").filter(Boolean);
  if (!palavras.every(palavra => normalizado.includes(palavra))) return false;
  if (minCentavos === null && maxCentavos === null) return true;
  if ([minCentavos, maxCentavos].some(limite => limite !== null && (!Number.isSafeInteger(limite) || limite < 0))) return false;
  if (precoDestacado === null || !Number.isFinite(precoDestacado) || precoDestacado < 0) return false;
  const centavos = Math.round(precoDestacado * 100);
  return Number.isSafeInteger(centavos) &&
    (minCentavos === null || centavos >= minCentavos) &&
    (maxCentavos === null || centavos <= maxCentavos);
}
