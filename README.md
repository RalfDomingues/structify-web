# Structify Web

Frontend Angular do Structify, aplicação web de apoio preliminar à concepção de paredes residenciais em alvenaria e madeira.

O MVP do TCC permite que o usuário configure uma parede, selecione materiais suportados, informe aberturas simplificadas, visualize estimativas de materiais e compreenda alertas/recomendações técnicas preliminares.

O fluxo permite escolher `m`, `cm` ou `mm` separadamente para cada dimensão da parede, porta ou janela e apresenta uma prévia 2D proporcional. Blocos cerâmicos e de concreto usam acabamentos visuais distintos.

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

A URL base da API pode ser definida pela variavel de ambiente `STRUCTIFY_API_URL`. Os comandos `npm run start` e `npm run build` geram o arquivo publico de configuracao antes de iniciar o Angular.

PowerShell:

```powershell
$env:STRUCTIFY_API_URL = 'https://api.exemplo.com'
npm run build
```

Sem a variavel, o valor padrao e `http://localhost:8080`. Como `config.js` e carregado em tempo de execucao, uma implantacao tambem pode substitui-lo sem recompilar a aplicacao.

O health check consumido pelo frontend é `GET /api/health`.

## Cenário de demonstração

1. Informe comprimento `4 m`, altura `3 m` e espessura `9 cm` para os materiais de alvenaria controlados.
2. Selecione bloco cerâmico ou parede de madeira em tábua e mata-junta.
3. Adicione uma porta de `0,80 m x 2,10 m`.
4. Calcule a análise e confira áreas, estimativas, recomendações e a prévia 2D.

## Limitações conhecidas

- Aberturas são posicionadas automaticamente na prévia; não existe edição livre.
- As composicoes de alvenaria atuais usam blocos de 9 cm e coeficientes SINAPI para blocos e argamassa.
- A perda de blocos ja esta incorporada ao coeficiente publicado pelo SINAPI e nao recebe percentual adicional.
- Nesse posicionamento automático lado a lado, a soma das larguras das aberturas deve caber no comprimento da parede.
- A espessura é indicada textualmente na visualização 2D.
- O sistema de madeira representa a variante controlada de tábua e mata-junta do norte do Paraná, com tábuas de 22 cm e mata-juntas de 6 cm; light wood frame fica para avaliação futura.
- Os quantitativos de madeira mostram separadamente fechamento, tábuas equivalentes, esteios, quadros, mata-juntas e enquadramento dos vãos. Espaçamento e perda continuam hipóteses preliminares sujeitas a validação técnica.
- Não há autenticação, persistência de análises, BIM, IFC ou editor CAD/3D.
- A URL da API é definida no arquivo de ambiente durante o build do frontend.

## Diretrizes do produto

- A primeira tela deve ser a ferramenta de análise, não uma landing page.
- O MVP analisa uma parede por vez.
- A interface deve deixar claro que os resultados são preliminares.
- A visualização deve apoiar a compreensão, sem tentar ser um CAD/BIM completo.
- Edição 3D livre é visão futura, não compromisso imediato do MVP.
- A dependencia `three` esta reservada para a visualizacao 3D manipulavel planejada e nao deve ser removida como dependencia ociosa antes da Etapa 19.

## Diretrizes visuais iniciais

- Usar uma base clara, técnica e discreta.
- Priorizar densidade operacional e leitura rápida.
- Reservar cores fortes para estados de sistema, como sucesso, atenção, alerta e erro.
- Evitar composição promocional ou hero page.
- Usar português brasileiro nos textos de interface.
