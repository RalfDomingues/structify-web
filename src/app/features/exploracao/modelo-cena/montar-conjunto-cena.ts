import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import type { AnaliseParedeConjunto } from '../../analise/formulario-analise/analise-conjunto';
import { formatarNumeroResultado } from '../../../shared/formatacao/numero-resultado';
import { adaptarAnaliseParaCena } from './adaptar-analise-para-cena';
import { criarResultadoCena } from './criar-resultado-cena';
import type { CenaAnalise, ElementoCena } from './modelo-cena';
import { deduplicarPilaresCena, pilarNoPlano } from './pilares-compartilhados';
import { secaoPilarNaPlanta } from './recortes-laje';

export interface LajeCompartilhada {
  comprimento: number;
  profundidade: number;
  espessura: number;
  altura: number;
  espessuraParede: number;
  madeira: boolean;
}

function transformacaoParede(parede: ParedeAdicionalProjeto | undefined) {
  if (!parede) return { x: 0, z: 0, rotacaoY: 0 };
  const sentido = parede.eixo === 'X'
    ? Math.sign(parede.fimZ - parede.inicioZ) : Math.sign(parede.fimX - parede.inicioX);
  return { x: parede.inicioX, z: parede.inicioZ,
    rotacaoY: parede.eixo === 'X' ? -sentido * Math.PI / 2 : sentido < 0 ? Math.PI : 0 };
}

export function montarConjuntoCena(
  analises: AnaliseParedeConjunto[], paredes: ParedeAdicionalProjeto[],
  laje: LajeCompartilhada | null,
): CenaAnalise {
  const elementos: ElementoCena[] = [];
  const vinculos: CenaAnalise['vinculos'] = [];
  const parcelasCarga: CenaAnalise['parcelasCarga'] = [];
  for (const analise of analises) {
    const idParede = analise.id === null ? 'principal' : String(analise.id);
    const parede = paredes.find(item => item.id === analise.id);
    const transformacao = transformacaoParede(parede);
    const cena = adaptarAnaliseParaCena(analise.configuracao, analise.resultado);
    elementos.push(...cena.elementos.map(elemento => ({ ...elemento,
      id: `${idParede}:${elemento.id}`, rotulo: `${analise.rotulo} · ${elemento.rotulo}`,
      paredeConjuntoId: idParede, materialConjunto: analise.configuracao.material,
      transformacaoConjunto: transformacao })));
    vinculos.push(...cena.vinculos.map(vinculo => ({ ...vinculo,
      origemId: `${idParede}:${vinculo.origemId}`, destinoId: `${idParede}:${vinculo.destinoId}` })));
    parcelasCarga.push(...cena.parcelasCarga.map(parcela => ({ ...parcela,
      id: `${idParede}:${parcela.id}`, origemId: `${idParede}:${parcela.origemId}`,
      destinoId: `${idParede}:${parcela.destinoId}` })));
  }
  deduplicarPilaresCena(elementos, vinculos, parcelasCarga);
  if (laje) {
    const area = laje.comprimento * laje.profundidade;
    const volume = area * laje.espessura;
    const recortesPlanta = elementos.filter(elemento => elemento.tipo === 'PILAR'
      && elemento.geometriaEspacial && elemento.geometriaEspacial.y < laje.altura
      && elemento.geometriaEspacial.y + elemento.geometriaEspacial.altura > laje.altura - laje.espessura)
      .map(elemento => secaoPilarNaPlanta(pilarNoPlano(
        elemento.geometriaEspacial!, elemento.transformacaoConjunto)));
    elementos.push({ id: 'laje-compartilhada', tipo: 'LAJE',
      rotulo: laje.madeira ? 'Piso superior compartilhado' : 'Laje compartilhada',
      posicao: { x: 8, y: 1, largura: 84, altura: 8 },
      geometriaEspacial: { x: 0, y: laje.altura - laje.espessura,
        z: -laje.espessuraParede / 2 - laje.profundidade,
        comprimento: laje.comprimento, altura: laje.espessura,
        profundidade: laje.profundidade, esquematica: true },
      recortesPlanta,
      resultados: [
        criarResultadoCena('Área compartilhada', `${formatarNumeroResultado(area)} m²`,
          'GEOMETRIA', 'NAO_SE_APLICA', 'Comprimento e profundidade do modelo 3D.',
          'Área = comprimento × profundidade.', 'Geometria informada no projeto.',
          'A área não define a distribuição de carga entre as paredes.'),
        criarResultadoCena('Volume geométrico bruto', `${formatarNumeroResultado(volume)} m³`,
          'QUANTITATIVO', 'NAO_SE_APLICA', 'Área e espessura do elemento compartilhado.',
          'Volume bruto = área da planta × espessura, sem descontar os recortes nos apoios.',
          'Geometria informada no projeto.',
          'Não inclui barrotes, apoios, encontros nem perdas de material; os recortes visuais ainda não entram neste volume.'),
      ] });
  }
  return { elementos, vinculos, parcelasCarga, modeloConjunto: true,
    elementoInicialSelecionadoId: elementos.find(elemento => elemento.tipo === 'PAREDE')?.id
      ?? elementos[0]?.id ?? '' };
}
