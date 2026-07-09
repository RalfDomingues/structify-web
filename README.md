# Structify Web

Frontend Angular do Structify, aplicação web de apoio preliminar à concepção de paredes residenciais em alvenaria e madeira.

O MVP do TCC deve permitir que o usuário configure uma parede, selecione materiais suportados, informe aberturas simplificadas, visualize estimativas de materiais e compreenda alertas/recomendações técnicas preliminares.

## Requisitos

- Node.js compatível com Angular 22.
- npm 11.
- Backend `structify-api` em execução para validar integrações.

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

## Diretrizes do produto

- A primeira tela deve ser a ferramenta de análise, não uma landing page.
- O MVP analisa uma parede por vez.
- A interface deve deixar claro que os resultados são preliminares.
- A visualização deve apoiar a compreensão, sem tentar ser um CAD/BIM completo.
- Edição 3D livre é visão futura, não compromisso imediato do MVP.

## Diretrizes visuais iniciais

- Usar uma base clara, técnica e discreta.
- Priorizar densidade operacional e leitura rápida.
- Reservar cores fortes para estados de sistema, como sucesso, atenção, alerta e erro.
- Evitar composição promocional ou hero page.
- Usar português brasileiro nos textos de interface.
