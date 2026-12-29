# Visagismo

App web que analisa o formato do rosto e o tipo do cabelo em pelo menos 3 fotos, pesquisa tendências na internet e sugere cortes e cores.

## Página no Claude (sem chave nem hospedagem)

https://claude.ai/artifact/6PxUkyrnsRuWiXYfwvXGDD

Cada pessoa usa a própria conta Claude, e a análise conta no limite de uso dela. A página começa visível só para o dono; para os amigos abrirem, use o botão de compartilhar. Depois de mudar o código, `npm run pagina` gera os arquivos em `pagina/pronta/` para republicar.

## Rodar no seu computador ou em hospedagem própria

1. Instale o [Node.js](https://nodejs.org) 22.18 ou mais novo. Nesta pasta, rode `npm install`.
2. Crie uma chave em https://platform.claude.com, copie `.env.example` para `.env` e cole a chave. Alternativa sem chave, no seu computador:
   `ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart`
3. Rode `npm start` e abra http://localhost:3000.

Para só conhecer as telas, sem chave nem custo: `npm run demo`. O resultado é um exemplo fixo.

## Como funciona

1. **Análise** (`src/visagista.ts`): o Claude vê as fotos e descreve rosto, cabelo e coloração, com nível de confiança. Se as fotos não servirem, pede novas.
2. **Tendências**: pesquisa na web só pelo estilo e pela curvatura do cabelo, sem fotos nem dados da pessoa. O resultado vale por 3 dias na memória.
3. **Recomendação**: 3 cortes e até 3 cores. "Em alta" só aparece com fonte (`src/regras.ts`).

## Publicar para os amigos (Render, plano gratuito)

1. Em https://platform.claude.com, defina um limite mensal de gastos: cada análise é cobrada na sua conta.
2. Em https://render.com, entre com o GitHub e escolha **New > Blueprint**. Selecione este repositório e o branch em que está o `render.yaml`.
3. Preencha `ANTHROPIC_API_KEY` (sua chave) e `CODIGO_ACESSO` (invente um com 10 caracteres ou mais, só letras, números e hífen).
4. Mande aos amigos o link com o código no fim: `https://seu-site.onrender.com/#seu-codigo`. O campo se preenche sozinho.

O limite é de 20 análises por dia somando todo mundo (`LIMITE_DIARIO`). A contagem fica na memória e zera quando o site reinicia; o limite de gastos do passo 1 é a garantia de verdade. No plano gratuito o site dorme sem uso, e a primeira visita demora a abrir.

Se quiser cortar o acesso, troque o `CODIGO_ACESSO`. O app não grava as fotos; a API do Claude pode retê-las por até 30 dias. Para abrir ao público, escreva antes uma política de privacidade (LGPD).

Desenvolvimento: `npm run check` e `npm test`.
