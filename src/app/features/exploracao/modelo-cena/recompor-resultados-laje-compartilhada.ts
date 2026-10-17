import { criarResultadoCena } from './criar-resultado-cena';
import type { ResultadoCena } from './modelo-cena';

const rotulosVerificacaoFaixaLaje = new Set(['Carga solicitante', 'Limite resistente']);

/** Mantém o par da faixa individual como referência, sem atribuí-lo à laje compartilhada. */
export function recomporResultadosLajeCompartilhada(
  resultadosReferencia: ResultadoCena[],
  resultadosCompartilhados: ResultadoCena[],
): ResultadoCena[] {
  const verificacoesFaixa = resultadosReferencia.filter((resultado) =>
    rotulosVerificacaoFaixaLaje.has(resultado.rotulo),
  );
  const carga = verificacoesFaixa.find((resultado) => resultado.rotulo === 'Carga solicitante');
  const limite = verificacoesFaixa.find((resultado) => resultado.rotulo === 'Limite resistente');
  const resultadoFaixa =
    carga || limite
      ? [
          criarResultadoCena(
            'Referência da faixa isolada de 1 m',
            `Solicitação ${carga?.valor ?? 'não informada'} · limite ${limite?.valor ?? 'não informado'}`,
            'VERIFICACAO',
            'NAO_VERIFICADO',
            'Valores retornados pela análise individual da parede principal.',
            'Perfil unidirecional de referência para uma faixa de 1 m; preservado somente para rastreabilidade.',
            carga?.rastreabilidade.fonte ||
              limite?.rastreabilidade.fonte ||
              'Análise individual da parede principal.',
            'Não representa a verificação da laje compartilhada. A distribuição e a verificação por pano, borda e continuidade ainda não estão modeladas.',
          ),
        ]
      : [];
  const resultadosGeometricos = resultadosReferencia.filter(
    (resultado) => !rotulosVerificacaoFaixaLaje.has(resultado.rotulo),
  );
  const verificacoesCompartilhadas = resultadosCompartilhados.filter((resultado) =>
    rotulosVerificacaoFaixaLaje.has(resultado.rotulo),
  );
  const demaisResultadosCompartilhados = resultadosCompartilhados.filter(
    (resultado) => !rotulosVerificacaoFaixaLaje.has(resultado.rotulo),
  );
  return [
    ...resultadosGeometricos,
    ...verificacoesCompartilhadas,
    ...demaisResultadosCompartilhados,
    ...resultadoFaixa,
  ];
}
