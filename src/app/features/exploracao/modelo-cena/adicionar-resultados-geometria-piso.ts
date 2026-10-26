import { formatarNumeroResultado } from '../../../shared/formatacao/numero-resultado';
import { criarResultadoCena } from './criar-resultado-cena';
import type { ResultadoCena } from './modelo-cena';
import type { LajeCompartilhada } from './laje-compartilhada';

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
        `${malhaApoios.panos.length} ${malhaApoios.panos.length === 1 ? 'pano' : 'panos'} · ` +
          `vão máximo ${formatarNumeroResultado(malhaApoios.vaoMaximo)} m`,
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
