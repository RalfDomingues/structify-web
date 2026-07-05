# Structify Web

Frontend Angular do Structify, aplicação de apoio preliminar a análise de elementos construtivos residenciais.

## Requisitos

- Node.js compatível com Angular 22.
- npm 11.
- Backend `structify-api` em execução para validar o health check.

## Comandos

```bash
npm install
npm run start
npm run build
npm run test
```

A aplicação local abre em `http://localhost:4200/`.

## Configuração da API

A URL base da API fica em `src/environments/environment.ts`.

Valor inicial:

```ts
apiUrl: 'http://localhost:8080'
```

O health check consumido pelo frontend é `GET /api/health`.

## Diretrizes visuais iniciais

- Usar uma base clara, técnica e discreta.
- Priorizar tons de azul e azul-esverdeado, alinhados ao tema Azure do Angular Material.
- Reservar cores fortes para estados de sistema, como sucesso, alerta e erro.
- Manter telas operacionais densas o suficiente para leitura rápida, sem composição de landing page.
- Usar português brasileiro nos textos de interface.
