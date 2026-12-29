// Liga a tela ao servidor. A página do Claude usa outro motor: pagina/motor.js.
const $ = (s) => document.querySelector(s);

export const SALVAR = { rotulo: "Imprimir ou salvar em PDF", acao: () => print() };

// O link de convite (site/#codigo) preenche sozinho; a parte depois do # não vai para o servidor.
if (location.hash.length > 1) {
  try { localStorage.setItem("codigo", decodeURIComponent(location.hash.slice(1))); } catch { /* sem armazenamento: digita à mão */ }
  history.replaceState(null, "", location.pathname);
}
try { $("#codigo").value = localStorage.getItem("codigo") ?? ""; } catch { /* idem */ }
fetch("/api/config").then((r) => r.json()).then((c) => { $("#campo-codigo").hidden = !c.precisa_codigo; }).catch(() => {});

/** Devolve a mensagem de erro, ou vazio se pode seguir. */
export function verificarAcesso() {
  const codigo = $("#codigo").value.trim();
  if (!$("#campo-codigo").hidden && !codigo) return "Digite o código de acesso.";
  try { localStorage.setItem("codigo", codigo); } catch { /* idem */ }
  return "";
}

export async function* executar(corpo, signal) {
  const r = await fetch("/api/analise", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Codigo-Acesso": encodeURIComponent($("#codigo").value.trim()) },
    body: JSON.stringify(corpo),
    signal,
  });
  if (!r.ok) {
    const { mensagem = "O servidor não respondeu. Tente de novo." } = await r.json().catch(() => ({}));
    throw Object.assign(new Error(mensagem), { visivel: true });
  }
  yield* linhas(r.body);
}

async function* linhas(corpo) {
  const leitor = corpo.pipeThrough(new TextDecoderStream()).getReader();
  let resto = "";
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) return;
    const partes = (resto + value).split("\n");
    resto = partes.pop();
    for (const p of partes) if (p) yield JSON.parse(p);
  }
}
