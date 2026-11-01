import type { AcaoEditor3d } from './acoes-editor-fachada-3d';

export type MenuContexto3d =
  | {
      alvo: 'PAREDE';
      x: number;
      y: number;
      origemX: number;
      origemY: number;
      centroHorizontal: number;
      centroVertical: number;
    }
  | {
      alvo: 'PAREDE_ADICIONAL';
      x: number;
      y: number;
      origemX: number;
      origemY: number;
      id: number;
      centroHorizontal: number;
      centroVertical: number;
    }
  | { alvo: 'APOIO'; x: number; y: number; origemX: number; origemY: number }
  | { alvo: 'ABERTURA'; x: number; y: number; indice: number }
  | { alvo: 'ABERTURA_ADICIONAL'; x: number; y: number; id: number; indice: number };

interface DadosMenuContexto3d {
  acao: AcaoEditor3d | null;
  cursor: { x: number; y: number };
  retangulo: { left: number; top: number; width: number; height: number };
  pontoParede?: { x: number; y: number } | null;
  dimensoesParedePrincipal?: { comprimento: number; altura: number };
}

/** `undefined` preserva o menu atual quando não há interseção válida para a ação. */
export function resolverMenuContexto3d(
  dados: DadosMenuContexto3d,
): MenuContexto3d | null | undefined {
  const { acao, cursor, retangulo, pontoParede, dimensoesParedePrincipal } = dados;
  if (!acao) return null;
  const origemX = cursor.x - retangulo.left;
  const origemY = cursor.y - retangulo.top;
  const x = Math.min(Math.max(0, origemX), Math.max(0, retangulo.width - 160));
  const alturaMenu = acao.tipo === 'PAREDE' || acao.tipo === 'PAREDE_ADICIONAL' ? 170 : 55;
  const y = Math.min(Math.max(0, origemY), Math.max(0, retangulo.height - alturaMenu));

  if (acao.tipo === 'ABERTURA_ADICIONAL' || acao.tipo === 'REDIMENSIONAR_ABERTURA_ADICIONAL')
    return { alvo: 'ABERTURA_ADICIONAL', x, y, id: acao.id, indice: acao.indice };
  if ('indice' in acao) return { alvo: 'ABERTURA', x, y, indice: acao.indice };
  if (acao.tipo === 'PAREDE_ADICIONAL')
    return pontoParede
      ? {
          alvo: 'PAREDE_ADICIONAL',
          x,
          y,
          origemX,
          origemY,
          id: acao.id,
          centroHorizontal: pontoParede.x,
          centroVertical: pontoParede.y,
        }
      : undefined;
  if (acao.tipo === 'VIGA' || acao.tipo === 'PILAR')
    return { alvo: 'APOIO', x, y, origemX, origemY };
  if (
    acao.tipo !== 'PAREDE' ||
    !pontoParede ||
    !dimensoesParedePrincipal ||
    pontoParede.x < 0 ||
    pontoParede.x > dimensoesParedePrincipal.comprimento ||
    pontoParede.y < 0 ||
    pontoParede.y > dimensoesParedePrincipal.altura
  )
    return undefined;
  return {
    alvo: 'PAREDE',
    x,
    y,
    origemX,
    origemY,
    centroHorizontal: pontoParede.x,
    centroVertical: pontoParede.y,
  };
}
