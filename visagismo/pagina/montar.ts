// Gera pagina/pronta/, os arquivos publicados como página do Claude, a partir do mesmo código do servidor.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { Analise, Recomendacao } from "../src/tipos.ts";

const raiz = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url));
const ler = (p: string) => readFileSync(raiz(p), "utf8");
const gravar = (p: string, s: string) => writeFileSync(raiz(`pagina/pronta/${p}`), s);
function trocar(s: string, de: string | RegExp, para: string): string {
  const r = s.replace(de, () => para);
  if (r === s) throw new Error(`Trecho não encontrado: ${de}`);
  return r;
}

mkdirSync(raiz("pagina/pronta"), { recursive: true });
for (const f of ["motor.js", "tendencias.js"]) copyFileSync(raiz(`pagina/${f}`), raiz(`pagina/pronta/${f}`));
copyFileSync(raiz("public/app.js"), raiz("pagina/pronta/app.js"));
for (const f of ["regras", "prompts"]) gravar(`${f}.js`, stripTypeScriptTypes(ler(`src/${f}.ts`)));
gravar("esquemas.js", `export const ESQUEMAS = ${JSON.stringify({ analise: z.toJSONSchema(Analise), recomendacao: z.toJSONSchema(Recomendacao) }, null, 1)};\n`);
gravar("estilo.css", trocar(trocar(ler("public/estilo.css"), /@font-face.*\n/, ""), "Bricolage,", '"Bricolage Grotesque",'));

let html = ler("public/index.html");
html = trocar(html, "</title>", `</title>
<meta name="claude:search" content="App de visagismo em português: a pessoa envia três fotos do rosto e do cabelo e recebe o formato do rosto, o tipo de cabelo, sugestões de corte e de cor e tendências com fontes. Também: consultor de corte de cabelo, simulador de estilo, análise de rosto, hairstyle advisor.">`);
html = trocar(html, '<link rel="stylesheet"', `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wdth,wght@12..96,75..100,200..800&display=swap">
<link rel="stylesheet"`);
html = trocar(html, /      <label class="campo" id="campo-codigo"[\s\S]*?<\/label>\n/, "");
html = trocar(html, /<p class="dica">Este app não guarda[^<]*<\/p>/, '<p class="dica">Esta página não guarda suas fotos. Elas vão para o Claude pela sua própria conta, contam no seu limite de uso e seguem as regras de privacidade dela.</p>');
html = html.replace(/<input type="radio" name="(\w+)" value="(\w+)"/g, '<input type="radio" id="$1-$2" name="$1" value="$2"');
html = trocar(html, 'name="descoloracao"', 'id="descoloracao" name="descoloracao"');
html = trocar(html, 'name="observacoes"', 'id="observacoes" name="observacoes"');
// Recupera o formulário quando uma nova versão recarrega a página (trecho do guia de páginas do Claude).
html = trocar(html, "</body>", String.raw`<script type="module">const h=self.claude?.hot,$=i=>document.getElementById(i),v=e=>/checkbox|radio/.test(e.type)?e.checked:e.value,was={},t={},L=new Promise(r=>addEventListener('DOMContentLoaded',r)).then(()=>document.querySelectorAll('input,textarea,select').forEach(e=>{if(/^[cr]|-o/.test(e.type)||!/[^a-z](file|pin(code)?)[^a-z]/i.test(['',e.type,e.id,e.name,''].join()))was[e.id]=v(e)}));let n=0;for(const x of['keydown','pointerdown'])addEventListener(x,e=>e.isTrusted&&(n=0),true);addEventListener('input',e=>{t[e.target.id]=1;h?.snapshot(()=>({_:Object.keys(t).filter(i=>i in was&&$(i)).map(i=>[i,was[i],v($(i))]),n:n+1}))},true);h?.ready(async d=>{await L;if((n=d.n|0)<9)d._?.forEach(([i,a,b])=>{const e=$(i),c=e&&v(e);if(e&&was[i]===a&&c!==b)if(b===!!b)e.click();else if(e.value=b,e.value!==b)e.value=c;else for(const x of['input','change'])e.dispatchEvent(new Event(x,{bubbles:true}))})})</script>\n</body>`.replace("\\n", "\n"));
gravar("index.html", html);
