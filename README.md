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

A URL base da API pode ser definida pela variável de ambiente `STRUCTIFY_API_URL`. Os comandos `npm run start` e `npm run build` geram o arquivo público de configuração antes de iniciar o Angular.

PowerShell:

```powershell
$env:STRUCTIFY_API_URL = 'https://api.exemplo.com'
npm run build
```

Sem a variável, o valor padrão é `http://localhost:8080`. Como `config.js` é carregado em tempo de execução, uma implantação também pode substituí-lo sem recompilar a aplicação.

O health check consumido pelo frontend é `GET /api/health`.

## Perfis locais

O seletor no cabeçalho permite criar, renomear e alternar perfis sem senha, além de criar e selecionar vários projetos por perfil. Salvar grava uma versão imutável do formulário na API; alterações ainda não salvas ficam como rascunho neste navegador. Para usar, configure `LOCAL_PROFILES_ENABLED=true` no `.env` da API e reinicie o backend. Perfis locais servem somente para desenvolvimento.

O fluxo atual também suporta cenas de várias paredes, edição geométrica no editor 3D e salvamento de versões dos projetos. A API analisa cada parede individualmente; o frontend reúne as respostas para apresentar a cena do conjunto. A geometria visual não comprova ligação estrutural.

## Cenário de demonstração

1. Informe comprimento `4 m`, altura `3 m` e espessura `9 cm` para os materiais de alvenaria controlados.
2. Selecione bloco cerâmico ou parede de madeira em tábua e mata-junta.
3. Adicione uma porta de `0,80 m x 2,10 m`.
4. Calcule a análise e confira áreas, estimativas, recomendações e a prévia 2D.

## Limitações conhecidas

- Aberturas são posicionadas automaticamente na prévia; não existe edição livre.
- As composições de alvenaria atuais usam blocos de 9 cm e coeficientes SINAPI para blocos e argamassa.
- A perda de blocos já está incorporada ao coeficiente publicado pelo SINAPI e não recebe percentual adicional.
- Nesse posicionamento automático lado a lado, a soma das larguras das aberturas deve caber no comprimento da parede.
- A espessura é indicada textualmente na visualização 2D.
- O sistema de madeira representa a variante controlada de tábua e mata-junta do norte do Paraná, com tábuas de 22 cm e mata-juntas de 6 cm; light wood frame fica para avaliação futura.
- Os quantitativos de madeira mostram separadamente fechamento, tábuas equivalentes, esteios, quadros, mata-juntas e enquadramento dos vãos. Espaçamento e perda continuam hipóteses preliminares sujeitas a validação técnica.
- Não há autenticação, análise estrutural global, BIM ou IFC. Perfis locais e versões de projeto são recursos de desenvolvimento, sem autenticação ou proteção de dados.
- A URL da API é definida por `STRUCTIFY_API_URL` ou pelo arquivo público `config.js`.

## Diretrizes do produto

- A primeira tela deve ser a ferramenta de análise, não uma landing page.
- Cada chamada individual à API analisa uma parede; a interface também reúne análises de várias paredes para a cena do conjunto.
- A interface deve deixar claro que os resultados são preliminares.
- A visualização deve apoiar a compreensão, sem tentar ser um CAD/BIM completo.
- Resultados técnicos devem separar valor, aplicabilidade, interpretação, fonte histórica, referências atuais e limitações.
- O editor 3D atual permite edição geométrica limitada ao fluxo previsto; edição CAD/BIM livre permanece fora do escopo.
- A dependência `three` está reservada para a visualização 3D manipulável planejada e não deve ser removida como dependência ociosa antes da Etapa 19.

## Diretrizes visuais iniciais

- Usar uma base clara, técnica e discreta.
- Priorizar densidade operacional e leitura rápida.
- Reservar cores fortes para estados de sistema, como sucesso, atenção, alerta e erro.
- Evitar composição promocional ou hero page.
- Usar português brasileiro nos textos de interface.
