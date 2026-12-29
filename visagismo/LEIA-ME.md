# Visagismo

App web que analisa o formato do rosto e o tipo do cabelo em pelo menos 3 fotos, pesquisa tendências na internet e sugere cortes e cores.

## Como usar

1. Instale o [Node.js](https://nodejs.org) 22.18 ou mais novo. Nesta pasta, rode `npm install`.
2. Crie uma chave em https://platform.claude.com, copie `.env.example` para `.env` e cole a chave. Alternativa sem chave, no seu computador:
   `ant auth login   # or set ANTHROPIC_API_KEY, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart`
3. Rode `npm start` e abra http://localhost:3000.

Para só conhecer as telas, sem chave nem custo: `npm run demo`. O resultado é um exemplo fixo.

## Como funciona

1. **Análise** (`src/visagista.ts`): o Claude vê as fotos e descreve rosto, cabelo e coloração, com nível de confiança. Se as fotos não servirem, pede novas.
2. **Tendências**: pesquisa na web só pelo estilo e pela curvatura do cabelo, sem fotos nem dados da pessoa. O resultado vale por 3 dias na memória.
3. **Recomendação**: 3 cortes e até 3 cores. "Em alta" só aparece com fonte (`src/regras.ts`).

## Antes de publicar na internet

- Fotos de rosto são dados pessoais (LGPD): escreva uma política de privacidade. O app não grava as fotos; a API do Claude pode retê-las por até 30 dias.
- Use HTTPS e um teto de gastos na conta da API. O limite de 10 análises por hora por IP fica na memória; atrás de um proxy, configure o `trust proxy` do Express.
- As sugestões orientam, mas não substituem a avaliação de um profissional.

Desenvolvimento: `npm run check` e `npm test`.
