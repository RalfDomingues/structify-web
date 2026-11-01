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
            'SOLICITACAO',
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
  const resultadosReferenciaSemVerificacao = resultadosReferencia.filter(
    (resultado) => !rotulosVerificacaoFaixaLaje.has(resultado.rotulo),
  );
  const verificacoesCompartilhadas = resultadosCompartilhados.filter((resultado) =>
    rotulosVerificacaoFaixaLaje.has(resultado.rotulo),
  );
  const demaisResultadosCompartilhados = resultadosCompartilhados.filter(
    (resultado) => !rotulosVerificacaoFaixaLaje.has(resultado.rotulo),
  );
  const referenciaPorRotulo = new Map(
    resultadosReferenciaSemVerificacao.map((resultado) => [resultado.rotulo, resultado]),
  );
  const resultadosUnicos = demaisResultadosCompartilhados.map((resultado) => {
    const referencia = referenciaPorRotulo.get(resultado.rotulo);
    if (
      referencia &&
      /^(Não calculad[oa]|Indisponível)$/.test(resultado.valor) &&
      !/^(Não calculad[oa]|Indisponível)$/.test(referencia.valor)
    )
      return referencia;
    return resultado;
  });
  const rotulosCompartilhados = new Set(
    demaisResultadosCompartilhados.map((resultado) => resultado.rotulo),
  );
  const complementaresReferencia = resultadosReferenciaSemVerificacao.filter(
    (resultado) => !rotulosCompartilhados.has(resultado.rotulo),
  );
  return [
    ...verificacoesCompartilhadas,
    ...resultadosUnicos,
    ...complementaresReferencia,
    ...resultadoFaixa,
  ];
}
