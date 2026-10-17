import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import type { AnaliseParedeConjunto } from '../../analise/formulario-analise/analise-conjunto';
import { formatarNumeroResultado } from '../../../shared/formatacao/numero-resultado';
import { criarResultadoCena } from './criar-resultado-cena';
import type { ResultadoCena } from './modelo-cena';
import { detectarJuntasCandidatas } from '../../analise/casa/topologia-juntas-paredes';
import type { LajeCompartilhada } from './laje-compartilhada';

export function adicionarResultadoJuntasGeometricas(
  resultados: ResultadoCena[],
  analises: AnaliseParedeConjunto[],
  paredes: ParedeAdicionalProjeto[],
): void {
  const paredePrincipal = analises.find((analise) => analise.id === null);
  const paredesParaTopologia = paredePrincipal
    ? [
        ...paredes,
        {
          id: -1,
          eixo: 'Z' as const,
          inicioX: 0,
          fimX: paredePrincipal.configuracao.comprimento,
          inicioZ: 0,
          fimZ: 0,
          espessura: paredePrincipal.configuracao.espessura,
        } as ParedeAdicionalProjeto,
      ]
    : paredes;
  const juntasCandidatas = detectarJuntasCandidatas(paredesParaTopologia);
  const nomesTipoJunta: Record<string, string> = {
    T: 'encontro em T',
    CRUZAMENTO: 'cruzamento',
    EXTREMIDADE: 'encontro de extremidade',
    PARALELA: 'paredes paralelas',
  };
  const nomesEstadoJunta: Record<string, string> = {
    CONTATO: 'contato entre faces',
    FRESTA: 'fresta',
    SOBREPOSICAO: 'sobreposição das geometrias',
  };
  resultados.push(
    criarResultadoCena(
      'Juntas geométricas candidatas',
      juntasCandidatas.length
        ? juntasCandidatas
            .map(
              (junta) =>
                `${junta.identificador}: paredes ${junta.paredeA < 0 ? 'principal' : junta.paredeA}/` +
                `${junta.paredeB < 0 ? 'principal' : junta.paredeB}, ${nomesTipoJunta[junta.tipo]}, ` +
                `${nomesEstadoJunta[junta.estado]} (${formatarNumeroResultado(junta.distanciaEntreFaces)} m) ` +
                `na posição X ${formatarNumeroResultado(junta.ponto.x)} m, Z ${formatarNumeroResultado(junta.ponto.z)} m`,
            )
            .join('; ')
        : 'Nenhuma junta candidata detectada.',
      'GEOMETRIA',
      'NAO_VERIFICADO',
      'Pares de paredes cujas faces estão em contato ou dentro da tolerância geométrica de 0,20 m.',
      'Classificação geométrica axis-aligned em T, cruzamento, extremidade ou paredes paralelas; identificadores vinculam cada candidato ao par de paredes.',
      'Geometria e espessuras cadastradas no projeto.',
      'Contato, fresta ou sobreposição visual não confirma identidade física, ligação estrutural, apoio construído nem transferência de carga.',
    ),
  );
}

export function adicionarResultadoAreaTributaria(
  resultados: ResultadoCena[],
  laje: LajeCompartilhada,
  analises: AnaliseParedeConjunto[],
  area: number,
): void {
  const malhaApoios = laje.malhaApoios;
  if (!malhaApoios) return;

  const areas = laje.madeira ? malhaApoios.areasPorParedeMadeira : malhaApoios.areasPorParede;
  const areaSomada = [...areas.values()].reduce((total, valor) => total + valor, 0);
  const linhas = [...areas.entries()]
    .filter(([, valor]) => valor > 1e-9)
    .map(([id, valor]) => {
      const nome =
        analises.find((analise) => analise.id === id)?.rotulo ??
        (id === null ? 'Parede principal' : `Parede ${id}`);
      return `${nome}: ${formatarNumeroResultado(valor)} m²`;
    });
  const conservaArea = Math.abs(areaSomada - area) <= Math.max(1e-6, area * 1e-9);
  resultados.push(
    criarResultadoCena(
      'Área tributária atribuída aos apoios',
      `${linhas.join('; ')} · soma ${formatarNumeroResultado(areaSomada)} m² / piso ` +
        `${formatarNumeroResultado(area)} m² · ${conservaArea ? 'área conservada' : 'divergência de área'}`,
      'GEOMETRIA',
      'NAO_VERIFICADO',
      'Partilha geométrica preliminar da carga do piso entre as paredes reconhecidas como estruturais.',
      laje.madeira
        ? 'Cada pano de madeira atribui metade da área às duas linhas opostas de apoio dos barrotes.'
        : 'Cada pano de concreto usa áreas de borda pela aproximação de linhas a 45°; a reação é convertida em carga média na viga.',
      laje.madeira
        ? 'Hipótese unidirecional preliminar do projeto.'
        : 'ABNT NBR 6118:2023, 14.7.6.1, como aproximação geométrica de áreas tributárias.',
      'Conservar área não verifica a placa, a distribuição local ao longo das vigas, as ligações nem as reações agregadas nos pilares.',
    ),
  );
}

export function adicionarResultadosGeometriaPanos(
  resultados: ResultadoCena[],
  laje: LajeCompartilhada,
): void {
  const malhaApoios = laje.malhaApoios;
  if (!malhaApoios) return;

  if (!laje.madeira)
    resultados.push(
      criarResultadoCena(
        'Panos e vão de referência',
        `${malhaApoios.panos.length} panos · vão máximo ${formatarNumeroResultado(malhaApoios.vaoMaximo)} m`,
        'GEOMETRIA',
        'NAO_SE_APLICA',
        malhaApoios.tipo === 'PERIMETRO'
          ? 'Contorno fechado sem divisórias estruturais internas.'
          : 'Divisórias estruturais completas em cruz e contorno fechado.',
        'Cada pano usa o menor vão entre vigas, e a faixa da API usa o maior desses vãos.',
        'Modelo geométrico do exemplo 3D; NBR 6118:2023, 14.7.6.1.',
        'A faixa unidirecional verifica apenas flexão simples. Continuidade, cortante, flecha e ligações não foram verificados.',
      ),
    );

  if (malhaApoios.maiorDesvioEncontro > 0.01)
    resultados.push(
      criarResultadoCena(
        'Desalinhamento dos encontros',
        `${formatarNumeroResultado(malhaApoios.maiorDesvioEncontro)} m`,
        'GEOMETRIA',
        'NAO_VERIFICADO',
        'Paredes quase alinhadas foram reconhecidas para permitir a análise preliminar.',
        'Maior distância entre extremidade desenhada e encontro ideal do contorno.',
        'Geometria do projeto informado.',
        'A proximidade não constitui ligação física; use a atração no editor para fechar o encontro.',
      ),
    );
}
