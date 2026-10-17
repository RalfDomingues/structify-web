import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import type { AnaliseParedeConjunto } from '../../analise/formulario-analise/analise-conjunto';
import { formatarNumeroResultado } from '../../../shared/formatacao/numero-resultado';
import { criarResultadoCena } from './criar-resultado-cena';
import type { ResultadoCena } from './modelo-cena';
import type { LajeCompartilhada } from './laje-compartilhada';

/** Relata pesos de paredes internas sem apoio da laje; não distribui essas cargas no modelo. */
export function adicionarResultadoDivisoriasSemApoio(
  resultados: ResultadoCena[],
  laje: LajeCompartilhada,
  paredes: ParedeAdicionalProjeto[],
  analises: AnaliseParedeConjunto[],
): void {
  const malhaApoios = laje.malhaApoios;
  if (!malhaApoios) return;

  const idsApoio = new Set(
    [...malhaApoios.areasPorParede.keys()].filter((id): id is number => id !== null),
  );
  const divisoriasSemApoioLaje = paredes.filter((parede) => {
    if (idsApoio.has(parede.id)) return false;
    if (parede.eixo === 'Z')
      return (
        Math.abs(parede.inicioZ - parede.fimZ) <= 0.2 &&
        parede.inicioZ < -0.2 &&
        parede.inicioZ > -laje.profundidade + 0.2 &&
        Math.min(parede.inicioX, parede.fimX) >= -0.2 &&
        Math.max(parede.inicioX, parede.fimX) <= laje.comprimento + 0.2
      );
    return (
      Math.abs(parede.inicioX - parede.fimX) <= 0.2 &&
      parede.inicioX > 0.2 &&
      parede.inicioX < laje.comprimento - 0.2 &&
      Math.max(parede.inicioZ, parede.fimZ) <= 0.2 &&
      Math.min(parede.inicioZ, parede.fimZ) >= -laje.profundidade - 0.2
    );
  });
  if (!divisoriasSemApoioLaje.length) return;

  const pesosDivisorias = divisoriasSemApoioLaje.map((parede) => {
    const analise = analises.find((item) => item.id === parede.id);
    const regra = analise?.resultado.resultadosRegrasTecnicas.find(
      (item) =>
        item.codigoRegra === 'CARGA_LINEAR_PAREDE_001' ||
        item.codigoRegra === 'CARGA_LINEAR_MADEIRA_001',
    );
    const peso = regra?.valor == null ? null : regra.valor * analise!.configuracao.comprimento;
    return { parede, nome: analise?.rotulo ?? `Parede ${parede.id}`, regra, peso };
  });
  const calculadas = pesosDivisorias.filter((item) => item.peso !== null);
  const pesoTotal = calculadas.reduce((total, item) => total + item.peso!, 0);
  const detalhePesos = pesosDivisorias
    .map((item) =>
      item.peso === null
        ? `${item.nome}: peso não calculado`
        : `${item.nome}: ${formatarNumeroResultado(item.peso)} kN (${formatarNumeroResultado(item.regra!.valor!)} kN/m × ${formatarNumeroResultado(
            item.parede.eixo === 'X'
              ? Math.abs(item.parede.fimZ - item.parede.inicioZ)
              : Math.abs(item.parede.fimX - item.parede.inicioX),
          )} m)`,
    )
    .join('; ');
  resultados.push(
    criarResultadoCena(
      'Peso de divisórias superiores',
      `${divisoriasSemApoioLaje.length} parede(s) interna(s) sem carga atribuída à laje · ` +
        `${calculadas.length}/${divisoriasSemApoioLaje.length} com peso estimado · soma ${formatarNumeroResultado(pesoTotal)} kN`,
      'SOLICITACAO',
      'NAO_VERIFICADO',
      'Paredes internas estão desenhadas dentro do perímetro, mas não pertencem às linhas de apoio da laje.',
      `${detalhePesos}. Valores lineares existentes da análise das paredes, multiplicados pelo comprimento; este total ainda não foi aplicado aos panos, vigas ou apoios da laje.`,
      'Resultados CARGA_LINEAR_PAREDE_001 (alvenaria) ou CARGA_LINEAR_MADEIRA_001 (vedação de madeira) da análise de cada parede.',
      'A ação permanente da laje permanece incompleta: a posição da divisória, a transferência para vigas/faixas da laje e o caminho até os apoios ainda não foram modelados. A ação linear de origem é preliminar e pode usar hipóteses de abertura ou espessura.',
    ),
  );
}
