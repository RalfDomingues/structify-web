import type { CenaAnalise, ElementoCena, GeometriaEspacialCena } from './modelo-cena';
import { criarResultadoCena } from './criar-resultado-cena';
import { formatarNumeroResultado } from '../../../shared/formatacao/numero-resultado';
import type { ResultadoPilar } from '../../../core/api/analise-geometrica.models';
import { formatarDimensoes } from '../../../shared/formatacao/dimensao-linear';
import { aplicarMatrizApresentacao, completarGruposResultados } from './apresentacao-resultados';
import { recortarPlantaLaje, secaoPilarNaPlanta } from './recortes-laje';
import { consumoConcretoC25Litros } from '../../analise/formulario-analise/consumo-concreto-c25';

export interface PilarNoPlano {
  x: number;
  z: number;
  larguraX: number;
  larguraZ: number;
  base: number;
  topo: number;
}

export function pilarNoPlano(
  geometria: GeometriaEspacialCena,
  transformacao = { x: 0, z: 0, rotacaoY: 0 },
): PilarNoPlano {
  const cosseno = Math.cos(transformacao.rotacaoY);
  const seno = Math.sin(transformacao.rotacaoY);
  const localX = geometria.x + geometria.comprimento / 2;
  const localZ = geometria.z + geometria.profundidade / 2;
  return {
    x: transformacao.x + cosseno * localX + seno * localZ,
    z: transformacao.z - seno * localX + cosseno * localZ,
    larguraX: Math.abs(cosseno) * geometria.comprimento + Math.abs(seno) * geometria.profundidade,
    larguraZ: Math.abs(seno) * geometria.comprimento + Math.abs(cosseno) * geometria.profundidade,
    base: geometria.y,
    topo: geometria.y + geometria.altura,
  };
}

export function pilaresCoincidentes(a: PilarNoPlano, b: PilarNoPlano): boolean {
  const tolerancia = 0.015;
  return (
    Math.abs(a.x - b.x) <= (a.larguraX + b.larguraX) / 2 + tolerancia &&
    Math.abs(a.z - b.z) <= (a.larguraZ + b.larguraZ) / 2 + tolerancia &&
    Math.min(a.topo, b.topo) > Math.max(a.base, b.base) + tolerancia
  );
}

export function deduplicarPilaresCena(
  elementos: ElementoCena[],
  vinculos: CenaAnalise['vinculos'],
  parcelasCarga: CenaAnalise['parcelasCarga'],
  consolidarAcoesDosLadosConectados = false,
): void {
  const representantes: ElementoCena[] = [];
  const idsCompartilhados = new Map<string, string>();
  const volumes = (elemento: ElementoCena) => [
    ...(elemento.geometriaEspacial
      ? [{ geometria: elemento.geometriaEspacial, transformacao: elemento.transformacaoConjunto }]
      : []),
    ...(elemento.volumesCompartilhados ?? []),
  ];
  for (const elemento of elementos) {
    if (elemento.tipo !== 'PILAR' || !elemento.geometriaEspacial) continue;
    const planoNovo = pilarNoPlano(elemento.geometriaEspacial, elemento.transformacaoConjunto);
    const encontrado = representantes.find((outro) =>
      volumes(outro).some((volume) =>
        pilaresCoincidentes(pilarNoPlano(volume.geometria, volume.transformacao), planoNovo),
      ),
    );
    if (!encontrado) {
      representantes.push(elemento);
      continue;
    }
    encontrado.apoioCompartilhado = true;
    idsCompartilhados.set(elemento.id, encontrado.id);
    const mesmaSecao = volumes(encontrado).some((volume) => {
      const planoExistente = pilarNoPlano(volume.geometria, volume.transformacao);
      return (
        Math.abs(planoExistente.x - planoNovo.x) < 0.002 &&
        Math.abs(planoExistente.z - planoNovo.z) < 0.002 &&
        Math.abs(planoExistente.larguraX - planoNovo.larguraX) < 0.002 &&
        Math.abs(planoExistente.larguraZ - planoNovo.larguraZ) < 0.002 &&
        Math.abs(planoExistente.base - planoNovo.base) < 0.002 &&
        Math.abs(planoExistente.topo - planoNovo.topo) < 0.002
      );
    });
    if (!mesmaSecao)
      (encontrado.volumesCompartilhados ??= []).push({
        geometria: elemento.geometriaEspacial,
        transformacao: elemento.transformacaoConjunto ?? { x: 0, z: 0, rotacaoY: 0 },
      });
    encontrado.rotulo += ` + ${elemento.rotulo}`;
    encontrado.correlacoesAnaliseParede = [
      ...(encontrado.correlacoesAnaliseParede ?? []),
      ...(elemento.correlacoesAnaliseParede ?? []),
    ];
    encontrado.resultados.push(
      ...elemento.resultados.map((resultado) => ({
        ...resultado,
        rotulo: `${elemento.rotulo} · ${resultado.rotulo}`,
      })),
    );
    if (elemento.acoesVigasPilar?.length) {
      const origemRepresentante =
        encontrado.acoesVigasPilar?.[0]?.origem ?? encontrado.rotulo.split(' + ')[0];
      encontrado.acoesVigasPilar = [
        ...(encontrado.acoesVigasPilar ?? []).map((parcela) => ({
          ...parcela,
          origem: parcela.origem ?? origemRepresentante,
        })),
        ...elemento.acoesVigasPilar.map((parcela) => ({ ...parcela, origem: elemento.rotulo })),
      ];
    }
  }
  for (const vinculo of vinculos) {
    vinculo.origemId = idsCompartilhados.get(vinculo.origemId) ?? vinculo.origemId;
    vinculo.destinoId = idsCompartilhados.get(vinculo.destinoId) ?? vinculo.destinoId;
  }
  for (const parcela of parcelasCarga) {
    parcela.origemId = idsCompartilhados.get(parcela.origemId) ?? parcela.origemId;
    parcela.destinoId = idsCompartilhados.get(parcela.destinoId) ?? parcela.destinoId;
  }
  for (const pilar of consolidarAcoesDosLadosConectados ? representantes : []) {
    // As ações da laje já são consolidadas pelo fluxo das vigas superiores por nó.
    // Removê-las daqui evita contar duas vezes a parcela que também chegou pela análise individual.
    const parcelas = (pilar.acoesVigasPilar ?? []).filter(
      (parcela) => !parcela.codigo.startsWith('LAJE_'),
    );
    if (!pilar.volumesCompartilhados?.length || !parcelas.length) continue;
    const permanente = parcelas
      .filter((parcela) => parcela.natureza === 'PERMANENTE')
      .reduce((soma, parcela) => soma + parcela.valorDeCalculo, 0);
    const variavel = parcelas
      .filter((parcela) => parcela.natureza === 'VARIAVEL')
      .reduce((soma, parcela) => soma + parcela.valorDeCalculo, 0);
    const semClassificacao = parcelas
      .filter((parcela) => parcela.natureza === 'NAO_INFORMADA')
      .reduce((soma, parcela) => soma + parcela.valorDeCalculo, 0);
    const memoria = parcelas
      .map(
        (parcela) =>
          `${parcela.origem ?? 'Parede conectada'} · ${parcela.descricao}: ` +
          `${formatarNumeroResultado(parcela.valorCaracteristico)} ` +
          `${parcela.unidade} × ${formatarNumeroResultado(parcela.coeficientePonderacao)} = ` +
          `${formatarNumeroResultado(parcela.valorDeCalculo)} ${parcela.unidade}`,
      )
      .join('; ');
    pilar.resultados.push(
      criarResultadoCena(
        'Ações das vigas dos lados conectados (G/Q)',
        `G ${formatarNumeroResultado(permanente)} kN · Q ${formatarNumeroResultado(variavel)} kN` +
          (semClassificacao
            ? ` · sem natureza ${formatarNumeroResultado(semClassificacao)} kN`
            : ''),
        'SOLICITACAO',
        'NAO_VERIFICADO',
        `Soma de ${parcelas.length} parcela(s) das análises individuais associadas ao apoio compartilhado.`,
        memoria,
        [...new Set(pilar.resultados.map((resultado) => resultado.rastreabilidade.fonte))]
          .filter(Boolean)
          .join('; ') || 'Análises individuais das paredes conectadas.',
        'A geometria fechada do exemplo 3D identifica o apoio comum. Esta soma exclui o peso próprio dos pilares individuais, ' +
          'e deixa as parcelas da laje no resultado de reações por borda para evitar dupla contagem. Ainda não recalcula uma ' +
          'seção única, não inclui a análise global do conjunto e não verifica ligações ou fundações.',
      ),
    );
  }
  for (const id of idsCompartilhados.keys()) {
    const indice = elementos.findIndex((elemento) => elemento.id === id);
    if (indice >= 0) elementos.splice(indice, 1);
  }
}

export function aplicarSecoesPilaresCompartilhados(
  elementos: ElementoCena[],
  resultados: ReadonlyMap<string, ResultadoPilar>,
): void {
  for (const pilar of elementos) {
    const resultado = resultados.get(pilar.id);
    const geometria = pilar.geometriaEspacial;
    if (pilar.tipo !== 'PILAR' || !resultado || !geometria) continue;
    const centroX = geometria.x + geometria.comprimento / 2;
    const centroZ = geometria.z + geometria.profundidade / 2;
    geometria.comprimento = resultado.maiorDimensao;
    geometria.profundidade = resultado.menorDimensao;
    geometria.x = centroX - geometria.comprimento / 2;
    geometria.z = centroZ - geometria.profundidade / 2;
    pilar.volumesCompartilhados = [];
    pilar.resultadoPilar = resultado;
    const volume = resultado.areaAdotada * resultado.alturaLivre;
    const manter = pilar.resultados.filter((item) => {
      const rotulo = item.rotulo.split(' · ').at(-1) ?? item.rotulo;
      return (
        ![
          'Dimensões do pilar',
          'Volume geométrico de concreto',
          'Consumo estimado de concreto C25',
          'Carga recebida das vigas',
          'Peso próprio do pilar (característico)',
          'Carga solicitante',
          'Limite resistente',
          'Ações das vigas dos lados conectados (G/Q)',
          'Reações da laje associadas geometricamente ao pilar',
        ].includes(rotulo) &&
        !rotulo.startsWith('Reação recebida da viga') &&
        !rotulo.startsWith('Peso próprio do pilar')
      );
    });
    pilar.resultados = [
      ...manter,
      criarResultadoCena(
        'Dimensões do pilar',
        formatarDimensoes(
          { nome: 'Altura', metros: resultado.alturaLivre },
          { nome: 'Largura', metros: resultado.menorDimensao },
          { nome: 'Profundidade', metros: resultado.maiorDimensao },
        ),
        'GEOMETRIA',
        'NAO_VERIFICADO',
        'Seção preliminar única calculada para o apoio compartilhado.',
        resultado.memoriaCalculo,
        resultado.fonte,
        resultado.limitacoes,
      ),
      criarResultadoCena(
        'Volume geométrico de concreto',
        `${formatarNumeroResultado(volume * 1000)} L`,
        'QUANTITATIVO',
        'NAO_SE_APLICA',
        'Volume de um único apoio compartilhado.',
        `V = área adotada × altura = ${formatarNumeroResultado(volume)} m³ × 1000 L/m³.`,
        'Geometria derivada da seção preliminar adotada.',
        'Estimativa geométrica; não inclui perdas, armadura, formas ou detalhamento executivo.',
      ),
      ...(pilar.fckPilar === 25
        ? [
            criarResultadoCena(
              'Consumo estimado de concreto C25',
              `${formatarNumeroResultado(consumoConcretoC25Litros(volume))} L`,
              'QUANTITATIVO',
              'NAO_SE_APLICA',
              'Seção final do apoio físico compartilhado.',
              `${formatarNumeroResultado(volume)} m³ × 1,103 m³/m³ × 1000 L/m³.`,
              'CAIXA/SINAPI, Caderno Técnico Concretagem para Estruturas de Concreto Armado, concreto usinado bombeável C25.',
              '10,3% de perdas e sobras incorporadas; sem acréscimo adicional.',
            ),
          ]
        : []),
      criarResultadoCena(
        'Carga recebida das vigas',
        `${formatarNumeroResultado(resultado.solicitacaoVigaDeCalculo)} kN`,
        'SOLICITACAO',
        'NAO_VERIFICADO',
        'Soma das ações características das vigas conectadas com os coeficientes do modelo.',
        resultado.memoriaCalculo,
        resultado.fonte,
        resultado.limitacoes,
      ),
      criarResultadoCena(
        'Peso próprio do pilar (característico)',
        `${formatarNumeroResultado(resultado.pesoProprioPilarCaracteristico)} kN`,
        'SOLICITACAO',
        'NAO_VERIFICADO',
        `Peso próprio do apoio de ${formatarNumeroResultado(resultado.alturaLivre)} m.`,
        resultado.memoriaCalculo,
        resultado.fonte,
        resultado.limitacoes,
      ),
      ...resultado.parcelasSolicitacao.map((parcela) =>
        criarResultadoCena(
          parcela.codigo.startsWith('PESO_PROPRIO_PILAR')
            ? 'Peso próprio do pilar (majorado para cálculo)'
            : `Ação no apoio — ${parcela.descricao}`,
          `${formatarNumeroResultado(parcela.valorDeCalculo)} ${parcela.unidade}`,
          'SOLICITACAO',
          'NAO_VERIFICADO',
          `${formatarNumeroResultado(parcela.valorCaracteristico)} ${parcela.unidade} × ` +
            `${formatarNumeroResultado(parcela.coeficientePonderacao)}.`,
          resultado.memoriaCalculo,
          resultado.fonte,
          resultado.limitacoes,
        ),
      ),
      ...(resultado.limiteCarga?.estado === 'CALCULADO_COMPARAVEL' &&
      resultado.limiteCarga.cargaSolicitanteKN != null &&
      resultado.limiteCarga.limiteResistenteKN != null
        ? [
            criarResultadoCena(
              'Carga solicitante',
              `${formatarNumeroResultado(resultado.limiteCarga.cargaSolicitanteKN)} kN`,
              'VERIFICACAO',
              'NAO_VERIFICADO',
              'Carga axial de cálculo do apoio compartilhado.',
              resultado.memoriaCalculo,
              resultado.limiteCarga.fonte,
              resultado.limiteCarga.limitacoes,
            ),
            criarResultadoCena(
              'Limite resistente',
              `${formatarNumeroResultado(resultado.limiteCarga.limiteResistenteKN)} kN`,
              'VERIFICACAO',
              resultado.limiteCarga.capacidadeSuficiente ? 'ATENDIDO' : 'NAO_ATENDIDO',
              'Perfil interno de referência.',
              resultado.limiteCarga.perfil,
              resultado.limiteCarga.fonte,
              resultado.limiteCarga.limitacoes,
            ),
          ]
        : []),
    ];
    aplicarMatrizApresentacao(pilar);
    completarGruposResultados([pilar]);
  }
  recalcularVolumeLiquidoLaje(elementos);
}

function recalcularVolumeLiquidoLaje(elementos: ElementoCena[]): void {
  const laje = elementos.find((elemento) => elemento.id === 'laje-compartilhada');
  const dados = laje?.quantitativoLajeCompartilhada;
  if (!laje || !dados || !laje.geometriaEspacial) return;
  const apoios = elementos
    .filter((elemento) => elemento.tipo === 'PILAR')
    .flatMap((elemento) => [
      ...(elemento.geometriaEspacial
        ? [{ geometria: elemento.geometriaEspacial, transformacao: elemento.transformacaoConjunto }]
        : []),
      ...(elemento.volumesCompartilhados ?? []),
    ])
    .filter(
      (volume) =>
        volume.geometria.y < laje.geometriaEspacial!.y + dados.espessura &&
        volume.geometria.y + volume.geometria.altura > laje.geometriaEspacial!.y,
    );
  const secoes = apoios.map((volume) => pilarNoPlano(volume.geometria, volume.transformacao));
  laje.recortesPlanta = secoes.map((secao) => secaoPilarNaPlanta(secao));
  const areaPlanta = { inicioX: 0, fimX: dados.comprimento, inicioZ: -dados.profundidade, fimZ: 0 };
  const areaLiquida = recortarPlantaLaje(
    areaPlanta,
    secoes.map((secao) => secaoPilarNaPlanta(secao, 0)),
  ).reduce(
    (total, parte) => total + (parte.fimX - parte.inicioX) * (parte.fimZ - parte.inicioZ),
    0,
  );
  const volumeLiquido = Math.max(0, areaLiquida * dados.espessura);
  const resultado = laje.resultados.find(
    (item) => item.rotulo === 'Volume após recortes dos apoios',
  );
  if (!resultado) return;
  const areaBruta = dados.comprimento * dados.profundidade;
  resultado.valor = dados.materialMadeira
    ? `${formatarNumeroResultado(volumeLiquido)} m³`
    : `${formatarNumeroResultado(volumeLiquido * 1000)} L`;
  resultado.rastreabilidade.regra =
    `V = (${formatarNumeroResultado(areaBruta)} m² − ` +
    `${formatarNumeroResultado(areaBruta - areaLiquida)} m² de seções dos apoios adotadas) ` +
    `× ${formatarNumeroResultado(dados.espessura)} m = ${formatarNumeroResultado(volumeLiquido)} m³.`;
  resultado.rastreabilidade.entrada =
    'Volume bruto da laje menos as seções finais dos pilares/esteios que atravessam sua espessura.';
}
