const $ = (s) => document.querySelector(s);

/** Cria elementos sempre com texto puro: nada vindo da IA ou da web vira HTML. */
function el(tag, props = {}, ...filhos) {
  const n = document.createElement(tag);
  Object.assign(n, props);
  n.append(...filhos.filter((f) => f !== null && f !== undefined && f !== ""));
  return n;
}

// ---------- Fotos ----------
const DESENHOS = {
  frente: '<path d="M28 44c0-22 10-32 22-32s22 10 22 32c0 24-10 44-22 44S28 68 28 44Z"/><path d="M50 6v90M20 38h60M20 62h60" stroke-dasharray="3 4"/>',
  perfil: '<path d="M66 90V76c10-6 14-18 13-32C78 22 64 12 48 13 34 14 27 24 28 38l-7 16 7 3v9c0 8 5 10 16 9v15"/><path d="M14 38h72M14 62h72" stroke-dasharray="3 4"/>',
  cabelo: '<path d="M22 92c-6-30-6-80 28-80s34 50 28 80M36 24c-6 18-3 46-6 68M50 12v80M64 24c6 18 3 46 6 68"/>',
};
const VAGAS = [
  { angulo: "frente", nome: "De frente", dica: "Testa à mostra, sem sorrir" },
  { angulo: "perfil", nome: "De lado", dica: "Perfil ou três quartos" },
  { angulo: "cabelo", nome: "Cabelo solto", dica: "Comprimento e textura naturais" },
];
/** @type {{angulo: string, url: string, dados: string}[]} */
let fotos = [];

/** Reduz para 1280 px e regrava em JPEG, o que também apaga GPS e outros metadados. */
async function prepararFoto(arquivo) {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const escala = Math.min(1, 1280 / Math.max(img.naturalWidth, img.naturalHeight));
    const tela = document.createElement("canvas");
    tela.width = Math.round(img.naturalWidth * escala);
    tela.height = Math.round(img.naturalHeight * escala);
    const ctx = tela.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, tela.width, tela.height);
    ctx.drawImage(img, 0, 0, tela.width, tela.height);
    return tela.toDataURL("image/jpeg", 0.88);
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function receber(arquivos, angulo) {
  $("#erro-fotos").textContent = "";
  for (const arquivo of arquivos) {
    if (angulo === "extra" && fotos.filter((f) => f.angulo === "extra").length >= 3) break;
    try {
      const url = await prepararFoto(arquivo);
      if (angulo !== "extra") fotos = fotos.filter((f) => f.angulo !== angulo);
      fotos.push({ angulo, url, dados: url.split(",")[1] });
    } catch {
      $("#erro-fotos").textContent = `Não foi possível abrir "${arquivo.name}". Use uma foto JPG ou PNG.`;
    }
  }
  desenharFotos();
}

function vaga({ angulo, nome, dica }, foto) {
  const entrada = el("input", { type: "file", accept: "image/*", className: "oculto-visual" });
  entrada.setAttribute("aria-label", `${foto ? "Trocar" : "Escolher"} foto: ${nome}`);
  entrada.onchange = () => receber(entrada.files, angulo);
  const rotulo = el("label", {}, entrada);
  if (foto) rotulo.append(el("img", { src: foto.url, alt: `Sua foto: ${nome}` }));
  else rotulo.insertAdjacentHTML("beforeend", `<svg viewBox="0 0 100 100" aria-hidden="true">${DESENHOS[angulo]}</svg>`);
  const caixa = el("div", { className: foto ? "vaga cheia" : "vaga" }, rotulo);
  if (foto) {
    const b = el("button", { type: "button", className: "remover", textContent: "Remover" });
    b.setAttribute("aria-label", `Remover foto: ${nome}`);
    b.onclick = () => { fotos = fotos.filter((f) => f !== foto); desenharFotos(); };
    caixa.append(b);
  }
  caixa.append(el("strong", { textContent: nome }), el("small", { textContent: dica }));
  return caixa;
}

function desenharFotos() {
  const extras = fotos.filter((f) => f.angulo === "extra");
  const caixas = VAGAS.map((v) => vaga(v, fotos.find((f) => f.angulo === v.angulo)));
  for (const f of extras) {
    const c = vaga({ angulo: "extra", nome: "Extra", dica: "" }, f);
    c.querySelector("input").remove();
    caixas.push(c);
  }
  $("#fotos").replaceChildren(...caixas);
  $("#mais-fotos").hidden = extras.length >= 3;
}
$("#extras").onchange = async (e) => { await receber([...e.target.files], "extra"); e.target.value = ""; };
desenharFotos();

// ---------- Código de acesso ----------
// O link de convite (site/#codigo) preenche sozinho; a parte depois do # não vai para o servidor.
if (location.hash.length > 1) {
  try { localStorage.setItem("codigo", decodeURIComponent(location.hash.slice(1))); } catch { /* sem armazenamento: digita à mão */ }
  history.replaceState(null, "", location.pathname);
}
try { $("#codigo").value = localStorage.getItem("codigo") ?? ""; } catch { /* idem */ }
fetch("/api/config").then((r) => r.json()).then((c) => { $("#campo-codigo").hidden = !c.precisa_codigo; }).catch(() => {});

// ---------- Envio ----------
let aborto = null;

function mostrar(id) {
  for (const s of ["formulario", "andamento", "resultado"]) $(`#${s}`).hidden = s !== id;
  scrollTo(0, 0);
}
function voltarComErro(mensagem) {
  mostrar("formulario");
  $("#erro-envio").textContent = mensagem;
  $("#erro-envio").scrollIntoView({ block: "center" });
}
function marcarEtapa(etapa) {
  let passou = false;
  for (const li of document.querySelectorAll("#etapas li")) {
    const atual = li.dataset.etapa === etapa;
    passou ||= atual;
    li.className = atual ? "atual" : passou ? "" : "feita";
    if (atual) li.setAttribute("aria-current", "step");
    else li.removeAttribute("aria-current");
  }
}

$("#formulario").onsubmit = async (e) => {
  e.preventDefault();
  $("#erro-envio").textContent = "";
  const faltam = VAGAS.filter((v) => !fotos.some((f) => f.angulo === v.angulo)).map((v) => v.nome.toLowerCase());
  if (faltam.length) return void ($("#erro-envio").textContent = `Falta foto: ${faltam.join(", ")}.`);
  if (!$("#consentimento").checked) return void ($("#erro-envio").textContent = "Marque a autorização para continuar.");

  const codigo = $("#codigo").value.trim();
  if (!$("#campo-codigo").hidden && !codigo) return void ($("#erro-envio").textContent = "Digite o código de acesso.");
  try { localStorage.setItem("codigo", codigo); } catch { /* idem */ }

  const d = new FormData(e.target);
  const corpo = {
    consentimento: true,
    preferencias: {
      estilo: d.get("estilo"), comprimento: d.get("comprimento"), manutencao: d.get("manutencao"), cor: d.get("cor"),
      descoloracao: d.has("descoloracao"), observacoes: d.get("observacoes"),
    },
    fotos: fotos.map(({ angulo, dados }) => ({ angulo, dados })),
  };
  mostrar("andamento");
  marcarEtapa("analise");
  $("#andamento h2").focus();
  aborto = new AbortController();
  let analise = null;
  let terminou = false;
  try {
    const r = await fetch("/api/analise", { method: "POST", headers: { "Content-Type": "application/json", "X-Codigo-Acesso": encodeURIComponent(codigo) }, body: JSON.stringify(corpo), signal: aborto.signal });
    if (!r.ok) return voltarComErro((await r.json().catch(() => ({}))).mensagem ?? "O servidor não respondeu. Tente de novo.");
    for await (const evento of linhas(r.body)) {
      if (evento.tipo === "etapa") marcarEtapa(evento.etapa);
      else if (evento.tipo === "analise") analise = evento.analise;
      else if (evento.tipo === "resultado") { terminou = true; desenharResultado(analise, evento); }
      else { terminou = true; voltarComErro(evento.mensagem); }
    }
    if (!terminou) voltarComErro("A conexão caiu antes do fim. Tente de novo.");
  } catch (erro) {
    if (erro.name === "AbortError") mostrar("formulario");
    else { console.error(erro); voltarComErro("Não foi possível concluir. Verifique a conexão e tente de novo."); }
  }
};
$("#cancelar").onclick = () => aborto?.abort();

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

// ---------- Resultado ----------
const FORMATOS = {
  oval: ["oval", "M100 20C146 20 160 70 156 118C152 172 126 216 100 216S48 172 44 118C40 70 54 20 100 20Z"],
  redondo: ["redondo", "M100 30C152 30 172 74 172 122S142 210 100 210S28 170 28 122S48 30 100 30Z"],
  quadrado: ["quadrado", "M100 28C150 28 164 50 164 90L161 160C158 188 128 210 100 210S42 188 39 160L36 90C36 50 50 28 100 28Z"],
  retangular: ["retangular", "M100 12C142 12 152 34 152 74L150 176C148 204 122 226 100 226S52 204 50 176L48 74C48 34 58 12 100 12Z"],
  coracao: ["coração", "M100 26C156 18 172 62 166 100C158 150 118 218 100 218S42 150 34 100C28 62 44 18 100 26Z"],
  triangular: ["triangular", "M100 24C132 24 142 52 148 92C154 124 170 144 164 170C156 200 128 212 100 212S44 200 36 170C30 144 46 124 52 92C58 52 68 24 100 24Z"],
  diamante: ["diamante", "M100 18C126 18 138 52 158 92C170 118 160 134 146 158C130 188 114 218 100 218S70 188 54 158C40 134 30 118 42 92C62 52 74 18 100 18Z"],
};
const NOMES = { medio: "médio", media: "média", nao_identificado: "não identificado" };
const nome = (v) => NOMES[v] ?? v;

function retrato(formato) {
  const t = document.createElement("template");
  t.innerHTML = `<svg viewBox="-24 0 224 240" role="img" aria-label="Contorno de rosto ${FORMATOS[formato][0]} com linhas de proporção">
    <path class="contorno" d="${FORMATOS[formato][1]}"/>
    <path class="eixo" d="M100 4V236M-22 82H192M-22 148H192"/>
    <text x="-22" y="76">testa</text><text x="-22" y="142">meio</text><text x="-22" y="206">queixo</text></svg>`;
  return t.content.firstChild;
}

const lista = (itens) => el("ul", {}, ...itens.map((i) => el("li", { textContent: i })));
const p = (textContent, className = "") => el("p", { textContent, className });
const rotulado = (titulo, texto) => el("div", {}, el("strong", { textContent: titulo }), p(texto));

function linkFontes(item, fontes) {
  const usadas = fontes.filter((f) => item.fontes.includes(f.n));
  if (!usadas.length) return null;
  const linha = el("p", { className: "fontes" }, "Em alta segundo: ");
  usadas.forEach((f, i) => linha.append(i ? "; " : "", el("a", { href: f.url, target: "_blank", rel: "noopener noreferrer", textContent: f.titulo })));
  return linha;
}

function cartaoCorte(c, i, fontes) {
  return el("div", { className: i ? "corte" : "corte principal" },
    i ? null : el("span", { className: "etiqueta", textContent: "Mais indicado para você" }),
    c.tendencia ? el("span", { className: "etiqueta alta", textContent: "Em alta" }) : null,
    el("h3", { textContent: c.nome }), p(c.descricao), p(c.por_que),
    el("div", { className: "pedir" }, el("strong", { textContent: "Mostre no salão" }), c.pedir_no_salao),
    el("div", { className: "duo" }, rotulado("Em casa", c.como_arrumar), rotulado("Manutenção", c.manutencao)),
    linkFontes(c, fontes));
}

function cartaoCor(c, fontes) {
  const mecha = el("div", { className: "mecha" });
  mecha.style.background = `repeating-linear-gradient(94deg, #fff2 0 2px, transparent 2px 7px, #0002 7px 9px, transparent 9px 13px), ${c.hex}`;
  return el("div", {}, mecha,
    c.tendencia ? el("span", { className: "etiqueta alta", textContent: "Em alta" }) : null,
    el("h3", { textContent: c.nome }), p(c.por_que),
    p(`${c.tecnica.replace(/\.$/, "")}. ${c.exige_descoloracao ? "Precisa descolorir." : "Sem descoloração."} ${c.manutencao}`),
    linkFontes(c, fontes));
}

function desenharResultado(a, { recomendacao: r, fontes, pesquisa_ok, demo }) {
  const novo = el("button", { type: "button", className: "botao-leve", textContent: "Fazer outra análise" });
  novo.onclick = () => mostrar("formulario");
  const salvar = el("button", { type: "button", className: "botao-leve", textContent: "Imprimir ou salvar em PDF" });
  salvar.onclick = () => print();
  const cab = a.cabelo;
  const secao = (titulo, ...f) => el("section", {}, el("h2", { textContent: titulo }), ...f);
  const extras = [r.barba && rotulado("Barba", r.barba), r.sobrancelha && rotulado("Sobrancelha", r.sobrancelha)].filter(Boolean);
  const titulo = el("h1", { tabIndex: -1, textContent: `Seu rosto tem formato ${a.rosto.formato === "coracao" ? "de" : ""} ${FORMATOS[a.rosto.formato][0]}`.replace("  ", " ") });

  $("#resultado").replaceChildren(...[
    demo ? p("Demonstração: este resultado é um exemplo fixo. As suas fotos não foram analisadas.", "aviso")
      : pesquisa_ok ? null : p("A pesquisa de tendências não funcionou desta vez. As sugestões abaixo consideram só o seu rosto, o seu cabelo e as suas preferências.", "aviso"),
    el("div", { className: "leitura" }, retrato(a.rosto.formato),
      el("div", {}, titulo, p(r.resumo), p(a.rosto.explicacao), p(`Confiança da leitura: ${nome(a.rosto.confianca)}`, "confianca"))),
    el("section", { className: "ficha" },
      el("div", {}, el("h3", { textContent: "O que valorizar" }), lista(a.rosto.valorizar), p(a.rosto.objetivo_visual, "dica")),
      el("div", {}, el("h3", { textContent: cab.curvatura === "nao_identificado" ? "Seu cabelo" : `Cabelo ${cab.curvatura}${cab.subtipo ? `, tipo ${cab.subtipo}` : ""}` }),
        p(`Fio ${nome(cab.espessura)}, densidade ${nome(cab.densidade)}. ${cab.observacoes}`), p(`Confiança da leitura: ${nome(cab.confianca)}`, "confianca")),
      a.coloracao ? el("div", {}, el("h3", { textContent: a.coloracao.subtom === "nao_identificado" ? "Subtom não identificado" : `Subtom ${a.coloracao.subtom}` }),
        p(a.coloracao.explicacao), p(`Confiança da leitura: ${nome(a.coloracao.confianca)}`, "confianca")) : null),
    secao("Cortes para você", ...r.cortes.map((c, i) => cartaoCorte(c, i, fontes))),
    r.cores.length ? secao("Cores que combinam", el("div", { className: "cores" }, ...r.cores.map((c) => cartaoCor(c, fontes))),
      p("As amostras são aproximadas: o tom final depende da cor atual e do histórico químico do cabelo. Faça teste de mecha.", "dica")) : null,
    secao("Cuidados e detalhes", el("div", { className: "duo" },
      el("div", {}, el("strong", { textContent: "No dia a dia" }), lista(r.cuidados)),
      r.evitar.length ? el("div", {}, el("strong", { textContent: "Melhor evitar" }), lista(r.evitar.map((x) => `${x.o_que}: ${x.por_que}`))) : null,
      ...extras)),
    el("section", { className: "acoes" }, salvar, novo),
  ].filter(Boolean));
  mostrar("resultado");
  titulo.focus({ preventScroll: true });
}
