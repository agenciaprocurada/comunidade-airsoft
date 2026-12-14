import { normalizarBusca, parseLimitePreco } from "./filtros-achados.ts";

export const RADAR_ENDPOINT = "https://tnguhnrzxunbdmosdllm.supabase.co/functions/v1/radar-ofertas";
export const RADAR_WHATSAPP = "555193491957";
export type EstadoRadar = "aguardando_confirmacao" | "ativo" | "cancelado" | "expirado" | "indisponivel";
export type PedidoRadar = { acao: "cadastrar"; produto: string; whatsapp: string; precoMaximo?: string; consentimento: true };
export type CadastroRadar = { token: string; confirmarUrl: string; expira_em: string };

export function prepararPedidoRadar(produto: string, whatsapp: string, preco: string, consentimento: boolean):
  { valido: true; pedido: PedidoRadar } | { valido: false; campo: "produto" | "whatsapp" | "preco" | "consentimento"; mensagem: string } {
  const interesse = produto.trim().replace(/\s+/g, " ");
  const termos = normalizarBusca(interesse).match(/[a-z0-9]+/g) ?? [];
  if (interesse.length < 3 || interesse.length > 120 || !termos.length || termos.length > 12 || termos.some(t => t.length > 40)) {
    return { valido: false, campo: "produto", mensagem: "Informe um produto com 3 a 120 caracteres e até 12 palavras." };
  }
  const telefone = whatsapp.trim();
  const digitos = telefone.replace(/\D/g, "");
  const nacional = digitos.startsWith("55") && [12, 13].includes(digitos.length) ? digitos.slice(2) : digitos;
  if (!/^\+?[\d\s().-]+$/.test(telefone) || !/^[1-9]{2}\d{8,9}$/.test(nacional)) {
    return { valido: false, campo: "whatsapp", mensagem: "Informe seu WhatsApp com DDD, como (51) 99999-9999." };
  }
  const limite = parseLimitePreco(preco);
  if (!limite.valido || (limite.centavos !== null && limite.centavos > 999_999_999_999)) {
    return { valido: false, campo: "preco", mensagem: "Informe um preço máximo válido em reais, como 199,90, ou deixe em branco." };
  }
  if (!consentimento) return { valido: false, campo: "consentimento", mensagem: "Marque a autorização para receber as ofertas no WhatsApp." };
  return { valido: true, pedido: { acao: "cadastrar", produto: interesse, whatsapp: telefone,
    ...(preco.trim() ? { precoMaximo: preco.trim() } : {}), consentimento: true } };
}

export function lerCadastroRadar(valor: unknown): CadastroRadar | null {
  if (!valor || typeof valor !== "object") return null;
  const v = valor as Record<string, unknown>;
  if (v.ok !== true || v.estado !== "aguardando_confirmacao" || typeof v.token !== "string" || !/^[a-f0-9]{64}$/.test(v.token) ||
    typeof v.expira_em !== "string" || !Number.isFinite(Date.parse(v.expira_em))) return null;
  const confirmarUrl = `https://wa.me/${RADAR_WHATSAPP}?text=${encodeURIComponent(`RADAR CONFIRMAR ${v.token}`)}`;
  if (typeof v.confirmarUrl !== "string") return null;
  try {
    const url = new URL(v.confirmarUrl);
    if (url.protocol !== "https:" || url.hostname !== "wa.me" || url.port || url.username || url.password || url.hash ||
      url.pathname !== `/${RADAR_WHATSAPP}` || Array.from(url.searchParams.keys()).length !== 1 ||
      url.searchParams.get("text") !== `RADAR CONFIRMAR ${v.token}`) return null;
  } catch { return null; }
  return { token: v.token, confirmarUrl, expira_em: v.expira_em };
}

export function lerEstadoRadar(valor: unknown): EstadoRadar | null {
  if (!valor || typeof valor !== "object") return null;
  const v = valor as Record<string, unknown>;
  return v.ok === true && typeof v.estado === "string" && ["aguardando_confirmacao", "ativo", "cancelado", "expirado", "indisponivel"].includes(v.estado)
    ? v.estado as EstadoRadar : null;
}

export function erroRadar(http: number): string {
  if (http === 429) return "Muitas tentativas. Aguarde um pouco antes de tentar novamente.";
  if (http === 400) return "Confira os campos e a autorização para receber ofertas e tente novamente.";
  return "O Radar está indisponível no momento. Tente novamente mais tarde.";
}
