import type { PilarCompartilhadoRequest } from '../../../core/api/analise-geometrica.models';
import type { CenaAnalise } from '../../exploracao/modelo-cena/modelo-cena';
import { pilarNoPlano } from '../../exploracao/modelo-cena/pilares-compartilhados';

export interface PedidoPilarConjunto {
  id: string;
  x: number;
  z: number;
  request: PilarCompartilhadoRequest;
}

/** Mantém o ID e a coordenada do apoio associados ao corpo enviado à API. */
export function prepararPedidosPilaresConjunto(cena: CenaAnalise): PedidoPilarConjunto[] {
  return cena.elementos
    .filter(
      (elemento) =>
        elemento.tipo === 'PILAR' &&
        elemento.apoioCompartilhado &&
        elemento.geometriaEspacial &&
        elemento.resultadoPilar &&
        elemento.fckPilar &&
        (elemento.acoesVigasPilar?.length ?? 0) + (elemento.acoesLajePilar?.length ?? 0) > 0,
    )
    .map((elemento) => {
      const centro = pilarNoPlano(elemento.geometriaEspacial!, elemento.transformacaoConjunto);
      const acoesVigas = (elemento.acoesVigasPilar ?? []).filter(
        (acao) => !acao.codigo.startsWith('PESO_PROPRIO_PILAR'),
      );
      const totaisPorCodigo = new Map<string, number>();
      for (const acao of acoesVigas)
        totaisPorCodigo.set(acao.codigo, (totaisPorCodigo.get(acao.codigo) ?? 0) + 1);
      const ocorrenciasPorCodigo = new Map<string, number>();
      const acoes = [
        ...acoesVigas.map((acao) => {
          const ocorrencia = (ocorrenciasPorCodigo.get(acao.codigo) ?? 0) + 1;
          ocorrenciasPorCodigo.set(acao.codigo, ocorrencia);
          const origem = acao.origem?.trim();
          const sufixoOrigem =
            origem
              ?.normalize('NFD')
              .replace(/[\u0300-\u036f]/g, '')
              .replace(/[^A-Za-z0-9]+/g, '_')
              .replace(/^_|_$/g, '')
              .toUpperCase() || 'SEM_ORIGEM';
          return {
            codigo:
              (totaisPorCodigo.get(acao.codigo) ?? 0) > 1
                ? `${acao.codigo}_${sufixoOrigem}_${ocorrencia}`
                : acao.codigo,
            descricao: origem ? `${acao.descricao} — ${origem}` : acao.descricao,
            valorCaracteristico: acao.valorCaracteristico,
            natureza: acao.natureza,
          };
        }),
        ...(elemento.acoesLajePilar ?? []).map((acao) => ({
          codigo: acao.codigo,
          descricao: acao.descricao,
          valorCaracteristico: acao.valorCaracteristico,
          natureza: acao.natureza,
        })),
      ];
      return {
        id: elemento.id,
        x: centro.x,
        z: centro.z,
        request: {
          alturaLivre: elemento.geometriaEspacial!.altura,
          fck: elemento.fckPilar!,
          posicao: 'CANTO' as const,
          acoes,
        },
      };
    });
}
