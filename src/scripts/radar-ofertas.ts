import { erroRadar, lerAssinaturaRadar, lerEstadoRadar, prepararPedidoRadar, RADAR_ENDPOINT, type AssinaturaRadar, type EstadoRadar } from "../lib/radar-ofertas";

let encerrar: (() => void) | undefined;

function iniciarRadar() {
  encerrar?.();
  const detalhes = document.querySelector<HTMLDetailsElement>("[data-radar-ofertas]");
  if (!detalhes) return;
  const conteudo = detalhes.querySelector<HTMLElement>("[data-radar-conteudo]")!;
  const form = detalhes.querySelector<HTMLFormElement>("[data-radar-form]")!;
  const produto = form.querySelector<HTMLInputElement>("#radar-produto")!;
  const telefone = form.querySelector<HTMLInputElement>("#radar-whatsapp")!;
  const preco = form.querySelector<HTMLInputElement>("#radar-preco")!;
  const consentimento = form.querySelector<HTMLInputElement>("#radar-consentimento")!;
  const enviar = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const erro = form.querySelector<HTMLElement>("[data-radar-erro]")!;
  const resultado = detalhes.querySelector<HTMLElement>("[data-radar-resultado]")!;
  const status = detalhes.querySelector<HTMLElement>("[data-radar-status]")!;
  const erroStatus = detalhes.querySelector<HTMLElement>("[data-radar-status-erro]")!;
  const verificar = detalhes.querySelector<HTMLButtonElement>("[data-radar-verificar]")!;
  const novo = detalhes.querySelector<HTMLButtonElement>("[data-radar-novo]")!;
  const atalhos = document.querySelectorAll<HTMLButtonElement>("[data-radar-usar-busca]");
  const controle = new AbortController(), { signal } = controle;
  let assinatura: AssinaturaRadar | null = null;
  let enviando = false, consultando = false;

  const mensagem = (elemento: HTMLElement, texto: string) => {
    if (elemento.textContent !== texto) elemento.textContent = texto;
    elemento.hidden = !texto;
  };
  const limparErro = () => {
    mensagem(erro, "");
    [produto, telefone, preco, consentimento].forEach(campo => campo.removeAttribute("aria-invalid"));
  };
  const ocupar = (valor: boolean) => {
    enviando = valor;
    [produto, telefone, preco, consentimento, enviar, ...atalhos].forEach(campo => { campo.disabled = valor; });
    enviar.textContent = valor ? "Criando alerta…" : "Criar alerta";
  };
  async function solicitar(body: object, httpEsperado: number): Promise<unknown> {
    const pedido = new AbortController(), abortar = () => pedido.abort();
    const limite = setTimeout(abortar, 12_000);
    signal.addEventListener("abort", abortar, { once: true });
    try {
      const resposta = await fetch(RADAR_ENDPOINT, { method: "POST", mode: "cors", credentials: "omit", cache: "no-store",
        headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body), signal: pedido.signal });
      if (!resposta.ok) throw new Error(erroRadar(resposta.status));
      if (resposta.status !== httpEsperado) throw new Error("Não foi possível criar ou consultar o alerta. Tente novamente.");
      try { return await resposta.json(); }
      catch { throw new Error("Não foi possível criar ou consultar o alerta. Tente novamente."); }
    } finally { clearTimeout(limite); signal.removeEventListener("abort", abortar); }
  }
  function mostrarEstado(estado: EstadoRadar) {
    const textos: Record<EstadoRadar, string> = {
      ativo: "Seu alerta está ativo para esta busca.",
      cancelado: "Alerta cancelado. Você pode criar outro quando quiser.",
      expirado: "Este alerta expirou. Você pode criar outro quando quiser.",
      indisponivel: "Não foi possível consultar o estado do alerta agora. Tente novamente.",
    };
    mensagem(status, textos[estado]);
  }
  async function consultar() {
    if (!assinatura || consultando || signal.aborted) return;
    const token = assinatura.token;
    consultando = true; verificar.disabled = true;
    try {
      const recebido = lerEstadoRadar(await solicitar({ acao: "status", token }, 200));
      if (!recebido) throw new Error("Estado não reconhecido.");
      if (signal.aborted || assinatura?.token !== token) return;
      mensagem(erroStatus, ""); mostrarEstado(recebido);
    } catch {
      if (!signal.aborted && assinatura?.token === token) mensagem(erroStatus, "Não foi possível consultar o estado do alerta agora. Tente novamente.");
    } finally { consultando = false; verificar.disabled = false; }
  }
  function novoPedido() {
    if (enviando) return;
    assinatura = null;
    telefone.value = ""; consentimento.checked = false;
    form.hidden = false; resultado.hidden = true;
    limparErro(); mensagem(erroStatus, "");
  }
  form.addEventListener("input", limparErro, { signal });
  form.addEventListener("submit", async evento => {
    evento.preventDefault();
    if (enviando) return;
    limparErro();
    const pedido = prepararPedidoRadar(produto.value, telefone.value, preco.value, consentimento.checked);
    if (!pedido.valido) {
      mensagem(erro, pedido.mensagem);
      const campo = { produto, whatsapp: telefone, preco, consentimento }[pedido.campo];
      campo.setAttribute("aria-invalid", "true"); campo.focus(); return;
    }
    ocupar(true);
    try {
      const recebido = lerAssinaturaRadar(await solicitar(pedido.pedido, 201));
      if (!recebido) throw new Error("Não foi possível criar o alerta. Tente novamente.");
      if (signal.aborted) return;
      assinatura = recebido;
      telefone.value = ""; consentimento.checked = false;
      form.hidden = true; resultado.hidden = false;
      mensagem(status, "Alerta criado! Vamos procurar uma oferta já disponível que corresponda à sua busca. Se houver, o envio seguirá os limites e horários acima. Depois, você receberá novas ofertas e quedas de preço.");
      status.focus();
    } catch (falha) {
      if (!signal.aborted) mensagem(erro, falha instanceof Error && !["TypeError", "AbortError"].includes(falha.name) ? falha.message : "Não foi possível criar o alerta agora. Tente novamente.");
    } finally { ocupar(false); }
  }, { signal });
  verificar.addEventListener("click", () => { void consultar(); }, { signal });
  novo.addEventListener("click", () => { novoPedido(); produto.focus(); }, { signal });
  atalhos.forEach(atalho => {
    atalho.hidden = false;
    atalho.addEventListener("click", () => {
      novoPedido();
      produto.value = document.querySelector<HTMLInputElement>("#achados-filtro-nome")?.value ?? "";
      preco.value = document.querySelector<HTMLInputElement>("#achados-filtro-max")?.value ?? "";
      detalhes.open = true; produto.focus();
    }, { signal });
  });
  encerrar = () => {
    controle.abort(); assinatura = null; telefone.value = ""; consentimento.checked = false;
    encerrar = undefined;
  };
  conteudo.hidden = false;
}

iniciarRadar();
document.addEventListener("astro:page-load", iniciarRadar);
document.addEventListener("astro:before-swap", () => encerrar?.());
