import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import { test } from "node:test";
import { executarDemo } from "../src/demo.ts";
import { aplicarRegras, extrairTendencias } from "../src/regras.ts";
import { criarApp } from "../src/server.ts";
import type { Preferencias, Recomendacao } from "../src/tipos.ts";

const pref: Preferencias = { estilo: "neutro", comprimento: "manter", manutencao: "baixa", cor: "sutil", descoloracao: false, observacoes: "" };
const corte = { nome: "x", descricao: "", por_que: "", pedir_no_salao: "", manutencao: "", como_arrumar: "" };
const cor = { nome: "c", hex: "#112233", tecnica: "", por_que: "", manutencao: "", exige_descoloracao: false, tendencia: false, fontes: [] };
const rec = (extra: Partial<Recomendacao>): Recomendacao => ({ resumo: "", cortes: [], cores: [], barba: null, sobrancelha: null, cuidados: [], evitar: [], ...extra });
const pesquisa = { texto: "", fontes: [{ n: 1, titulo: "A", url: "https://a.com" }, { n: 2, titulo: "B", url: "https://b.com" }] };

test("'em alta' só permanece com fonte que existe", () => {
  const r = aplicarRegras(rec({ cortes: [
    { ...corte, tendencia: true, fontes: [1, 1, 9] },
    { ...corte, tendencia: true, fontes: [9] },
    { ...corte, tendencia: false, fontes: [2] },
  ] }), pesquisa, pref);
  assert.deepEqual(r.recomendacao.cortes.map((c) => [c.tendencia, c.fontes]), [[true, [1]], [false, []], [false, []]]);
  assert.deepEqual(r.fontes.map((f) => f.n), [1]);
});

test("limites de cor da pessoa são respeitados", () => {
  const cores = [cor, { ...cor, exige_descoloracao: true }, { ...cor, hex: "red;background:url(x)" }];
  assert.deepEqual(aplicarRegras(rec({ cores }), pesquisa, pref).recomendacao.cores.map((c) => c.hex), ["#112233", "#6b5a4e"]);
  assert.equal(aplicarRegras(rec({ cores }), pesquisa, { ...pref, descoloracao: true }).recomendacao.cores.length, 3);
  assert.equal(aplicarRegras(rec({ cores }), pesquisa, { ...pref, cor: "sem_cor" }).recomendacao.cores.length, 0);
});

test("citações viram fontes numeradas, sem repetir nem aceitar links estranhos", () => {
  const cita = (url: string) => ({ type: "web_search_result_location", url, title: null });
  const t = extrairTendencias([
    { type: "server_tool_use" },
    { type: "text", text: "Bob", citations: [cita("https://a.com/1"), cita("javascript:alert(1)")] },
    { type: "text", text: " e pixie", citations: [cita("https://b.com"), cita("https://a.com/1")] },
  ]);
  assert.equal(t.texto, "Bob [1] e pixie [2, 1]");
  assert.deepEqual(t.fontes.map((f) => f.titulo), ["a.com", "b.com"]);
});

test("servidor valida o pedido, transmite o resultado e limita o uso", async (t) => {
  const s = criarApp(executarDemo, { limiteDiario: 1, codigo: "tesoura-é-ouro" }).listen(0, "127.0.0.1");
  t.after(() => s.close());
  await new Promise((ok) => s.once("listening", ok));
  const enviar = (corpo: unknown, codigo = "tesoura-é-ouro") =>
    fetch(`http://127.0.0.1:${(s.address() as AddressInfo).port}/api/analise`, { method: "POST", headers: { "Content-Type": "application/json", "X-Codigo-Acesso": encodeURIComponent(codigo) }, body: JSON.stringify(corpo) });
  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(200)]).toString("base64");
  const foto = { angulo: "frente", dados: jpeg };
  const bom = { consentimento: true, preferencias: pref, fotos: [foto, foto, foto] };

  assert.equal((await enviar({ ...bom, fotos: [foto, foto] })).status, 400);
  assert.equal((await enviar({ ...bom, consentimento: false })).status, 400);
  assert.equal((await enviar({ ...bom, fotos: [foto, foto, { ...foto, dados: Buffer.alloc(200).toString("base64") }] })).status, 400);
  assert.equal((await enviar(bom, "errado")).status, 401);
  const r = await enviar(bom);
  const eventos = (await r.text()).trim().split("\n").map((l) => JSON.parse(l));
  assert.deepEqual(eventos.map((e) => e.tipo), ["etapa", "analise", "etapa", "etapa", "resultado"]);
  assert.ok(eventos.at(-1).recomendacao.cores.every((c: { exige_descoloracao: boolean }) => !c.exige_descoloracao));
  assert.equal((await enviar(bom)).status, 429);
});
