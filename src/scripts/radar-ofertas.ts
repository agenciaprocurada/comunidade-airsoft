import { erroRadar, lerCadastroRadar, lerEstadoRadar, prepararPedidoRadar, RADAR_ENDPOINT, type CadastroRadar, type EstadoRadar } from "../lib/radar-ofertas";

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
  const prazo = detalhes.querySelector<HTMLElement>("[data-radar-prazo]")!;
  const confirmar = detalhes.querySelector<HTMLAnchorElement>("[data-radar-confirmar]")!;
  const erroStatus = detalhes.querySelector<HTMLElement>("[data-radar-status-erro]")!;
  const verificar = detalhes.querySelector<HTMLButtonElement>("[data-radar-verificar]")!;
  const novo = detalhes.querySelector<HTMLButtonElement>("[data-radar-novo]")!;
  const atalhos = document.querySelectorAll<HTMLButtonElement>("[data-radar-usar-busca]");
  const controle = new AbortController(), { signal } = controle;
  let cadastro: CadastroRadar | null = null;
  let estado: EstadoRadar = "aguardando_confirmacao";
  let enviando = false, consultando = false;
  let acompanharAte = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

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
    enviar.textContent = valor ? "Criando alerta…" : "Criar alerta e confirmar no WhatsApp";
  };
  async function solicitar(body: object, httpEsperado = 200): Promise<unknown> {
    const pedido = new AbortController(), abortar = () => pedido.abort();
    const limite = setTimeout(abortar, 12_000);
    signal.addEventListener("abort", abortar, { once: true });
    try {
      const resposta = await fetch(RADAR_ENDPOINT, { method: "POST", mode: "cors", credentials: "omit", cache: "no-store",
        headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body), signal: pedido.signal });
      if (!resposta.ok) throw new Error(erroRadar(resposta.status));
      if (resposta.status !== httpEsperado) throw new Error("Não foi possível confirmar a resposta do Radar. Tente novamente.");
      try { return await resposta.json(); }
      catch { throw new Error("Não foi possível confirmar a resposta do Radar. Tente novamente."); }
    } finally { clearTimeout(limite); signal.removeEventListener("abort", abortar); }
  }
  function agendar() {
    clearTimeout(timer);
    if (cadastro && !document.hidden && estado === "aguardando_confirmacao" && Date.now() < acompanharAte) {
      timer = setTimeout(() => { if (Date.now() < acompanharAte) void consultar(); }, 10_000);
    }
  }
  function mostrarEstado() {
    const textos: Record<EstadoRadar, string> = {
      aguardando_confirmacao: "Aguardando confirmação: abra o WhatsApp e envie a mensagem para ativar o alerta.",
      ativo: "Alerta ativo. Sua confirmação no WhatsApp foi recebida.",
      cancelado: "Alerta cancelado. Você pode criar outro quando quiser.",
      expirado: "Este pedido expirou. Crie um novo alerta para confirmar pelo WhatsApp.",
      indisponivel: "Não foi possível confirmar o estado do alerta agora. Tente verificar novamente.",
    };
    mensagem(status, textos[estado]);
    confirmar.hidden = estado !== "aguardando_confirmacao";
    prazo.hidden = estado !== "aguardando_confirmacao";
    verificar.hidden = ["cancelado", "expirado"].includes(estado);
  }
  async function consultar() {
    if (!cadastro || consultando || document.hidden || signal.aborted) return;
    const token = cadastro.token;
    consultando = true; verificar.disabled = true;
    try {
      const recebido = lerEstadoRadar(await solicitar({ acao: "status", token }));
      if (!recebido) throw new Error("Não foi possível verificar a confirmação agora.");
      if (signal.aborted || cadastro?.token !== token) return;
      estado = recebido; mensagem(erroStatus, ""); mostrarEstado();
    } catch {
      if (!signal.aborted && cadastro?.token === token) mensagem(erroStatus, "Não foi possível verificar a confirmação agora. Tente novamente.");
    } finally { consultando = false; verificar.disabled = false; agendar(); }
  }
  function novoPedido() {
    if (enviando) return;
    clearTimeout(timer); cadastro = null; acompanharAte = 0;
    telefone.value = ""; consentimento.checked = false;
    form.hidden = false; resultado.hidden = true;
    confirmar.removeAttribute("href"); limparErro(); mensagem(erroStatus, "");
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
      const recebido = lerCadastroRadar(await solicitar(pedido.pedido, 202));
      if (!recebido) throw new Error("Não foi possível preparar a confirmação. Tente novamente.");
      if (signal.aborted) return;
      cadastro = recebido; estado = "aguardando_confirmacao";
      acompanharAte = Math.min(Date.now() + 5 * 60_000, Date.parse(recebido.expira_em));
      telefone.value = ""; consentimento.checked = false;
      confirmar.href = recebido.confirmarUrl;
      prazo.textContent = `Envie a confirmação até ${new Date(recebido.expira_em).toLocaleString("pt-BR")}.`;
      form.hidden = true; resultado.hidden = false;
      mostrarEstado(); status.focus();
      void consultar();
    } catch (falha) {
      if (!signal.aborted) mensagem(erro, falha instanceof Error && !["TypeError", "AbortError"].includes(falha.name) ? falha.message : "Não foi possível cadastrar o alerta agora. Tente novamente.");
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
  document.addEventListener("visibilitychange", () => {
    clearTimeout(timer);
    if (!document.hidden && estado === "aguardando_confirmacao" && Date.now() < acompanharAte) void consultar();
  }, { signal });
  encerrar = () => {
    controle.abort(); clearTimeout(timer); cadastro = null; telefone.value = ""; consentimento.checked = false;
    encerrar = undefined;
  };
  conteudo.hidden = false;
}

iniciarRadar();
document.addEventListener("astro:page-load", iniciarRadar);
document.addEventListener("astro:before-swap", () => encerrar?.());
