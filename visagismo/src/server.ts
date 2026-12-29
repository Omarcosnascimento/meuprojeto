import { createHash, timingSafeEqual } from "node:crypto";
import { existsSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import express, { type NextFunction, type Request, type RequestHandler, type Response } from "express";
import { rateLimit } from "express-rate-limit";
import { executarDemo } from "./demo.ts";
import { ehJpeg } from "./regras.ts";
import { PedidoAnalise, type Evento } from "./tipos.ts";
import { executar, mensagemDeErro } from "./visagista.ts";

const caminho = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url));

type Opcoes = { limiteDiario?: number; codigo?: string };

const resumo = (s: string) => createHash("sha256").update(s).digest();
function codigoConfere(recebido: string | undefined, codigo: string): boolean {
  try {
    return timingSafeEqual(resumo(decodeURIComponent(recebido ?? "")), resumo(codigo));
  } catch {
    return false;
  }
}

export function criarApp(fluxo: (p: PedidoAnalise, s: AbortSignal) => AsyncGenerator<Evento>, { limiteDiario = 20, codigo }: Opcoes = {}) {
  const app = express();
  app.disable("x-powered-by");
  app.use((_req, res, next) => {
    res.set({
      "Content-Security-Policy": "default-src 'self'; img-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    });
    next();
  });
  app.use(express.static(caminho("public")));
  app.use("/fonte", express.static(caminho("node_modules/@fontsource-variable/bricolage-grotesque/files")));

  app.get("/api/config", (_req, res) => {
    res.set("Cache-Control", "no-store").json({ precisa_codigo: Boolean(codigo) });
  });

  // Confere o código antes de ler as fotos, para nem processar pedidos de estranhos.
  const exigirCodigo: RequestHandler = (req, res, next) => {
    if (codigo && !codigoConfere(req.get("x-codigo-acesso"), codigo)) {
      res.status(401).json({ mensagem: "Código de acesso incorreto. Confira com quem enviou o link." });
      return;
    }
    next();
  };
  const validar: RequestHandler = (req, res, next) => {
    const pedido = PedidoAnalise.safeParse(req.body);
    if (!pedido.success || !pedido.data.fotos.every((f) => ehJpeg(f.dados))) {
      res.status(400).json({ mensagem: "Envie de 3 a 6 fotos válidas e aceite o uso das imagens." });
      return;
    }
    res.locals.pedido = pedido.data;
    next();
  };
  // Cada análise custa dinheiro na API: o limite é do site inteiro, não por pessoa.
  const limite = rateLimit({
    windowMs: 24 * 60 * 60 * 1000,
    limit: limiteDiario,
    keyGenerator: () => "site",
    legacyHeaders: false,
    message: { mensagem: "O site atingiu o limite de análises de hoje. Tente amanhã." },
  });

  app.post("/api/analise", exigirCodigo, express.json({ limit: "15mb" }), validar, limite, async (_req, res) => {
    const pedido: PedidoAnalise = res.locals.pedido;
    const aborto = new AbortController();
    res.on("close", () => aborto.abort());
    res.set({ "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" });
    const enviar = (e: Evento) => res.write(JSON.stringify(e) + "\n");
    try {
      for await (const evento of fluxo(pedido, aborto.signal)) enviar(evento);
    } catch (e) {
      if (aborto.signal.aborted) return;
      console.error("Falha na análise:", e instanceof Error ? e.message : e);
      enviar({ tipo: "erro", mensagem: mensagemDeErro(e) });
    }
    res.end();
  });

  app.use((err: { status?: number }, _req: Request, res: Response, _next: NextFunction) => {
    const grande = err.status === 413;
    res.status(err.status ?? 500).json({ mensagem: grande ? "As fotos são grandes demais." : "Não foi possível ler o pedido." });
  });
  return app;
}

if (import.meta.main ?? process.argv[1] === fileURLToPath(import.meta.url)) {
  if (existsSync(caminho(".env"))) process.loadEnvFile(caminho(".env"));
  const demo = process.argv.includes("--demo");
  const host = process.env.HOST || "127.0.0.1";
  const codigo = process.env.CODIGO_ACESSO?.trim();
  const limiteDiario = Number(process.env.LIMITE_DIARIO || 20);
  // Aberto à rede sem código, qualquer estranho gastaria os créditos da API.
  if (!demo && host !== "127.0.0.1" && host !== "localhost" && (codigo?.length ?? 0) < 10) {
    console.error("Defina CODIGO_ACESSO com pelo menos 10 caracteres antes de abrir o app para outras pessoas.");
    process.exit(1);
  }
  if (!Number.isInteger(limiteDiario) || limiteDiario < 1) {
    console.error("LIMITE_DIARIO precisa ser um número inteiro maior que zero.");
    process.exit(1);
  }
  const servidor = criarApp(demo ? executarDemo : executar, { codigo, limiteDiario }).listen(Number(process.env.PORT || 3000), host, (erro?: Error) => {
    if (erro) {
      console.error("Não foi possível iniciar:", erro.message);
      process.exit(1);
    }
    console.log(`Visagismo ${demo ? "(demonstração) " : ""}em http://localhost:${(servidor.address() as AddressInfo).port}`);
  });
}
