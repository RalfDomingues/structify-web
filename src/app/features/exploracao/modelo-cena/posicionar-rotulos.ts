import { ElementoCena } from './modelo-cena';

interface Caixa {
  x: number;
  y: number;
  largura: number;
  altura: number;
}

export function posicionarRotulosDosPaineis(elementos: ElementoCena[]): void {
  const obstaculos = elementos.flatMap(caixasOcupadasPorElemento);
  const candidatos = [15, 50, 85].flatMap((y) => [50, 25, 75].map((x) => ({ x, y })));
  for (const painel of elementos.filter((elemento) => elemento.tipo === 'PAREDE')) {
    const posicaoLivre = candidatos.find((candidato) => {
      const larguraRotulo = Math.min(18, painel.posicao.largura * 0.8);
      const alturaRotulo = 5;
      const centroX = painel.posicao.x + (painel.posicao.largura * candidato.x) / 100;
      const centroY = painel.posicao.y + (painel.posicao.altura * candidato.y) / 100;
      const caixa = {
        x: centroX - larguraRotulo / 2,
        y: centroY - alturaRotulo / 2,
        largura: larguraRotulo,
        altura: alturaRotulo,
      };
      return !obstaculos.some((obstaculo) => retangulosSeInterceptam(caixa, obstaculo));
    });
    painel.posicaoRotulo = posicaoLivre
      ? { ...posicaoLivre, externo: false }
      : { x: 50, y: -8, externo: true };
  }
}

function caixasOcupadasPorElemento(elemento: ElementoCena): Caixa[] {
  if (elemento.tipo === 'ABERTURA') return [elemento.posicao];
  if (elemento.tipo !== 'VERGA' && elemento.tipo !== 'CONTRAVERGA') return [];
  const largura = Math.max(
    elemento.posicao.largura,
    Math.min(16, 4 + elemento.rotulo.length * 0.65),
  );
  const altura = 3.5;
  const centroX = elemento.posicao.x + elemento.posicao.largura / 2;
  const y =
    elemento.tipo === 'VERGA'
      ? elemento.posicao.y - altura - 0.5
      : elemento.posicao.y + elemento.posicao.altura + 0.5;
  return [{ x: centroX - largura / 2, y, largura, altura }];
}

function retangulosSeInterceptam(a: Caixa, b: Caixa): boolean {
  return (
    a.x < b.x + b.largura && a.x + a.largura > b.x && a.y < b.y + b.altura && a.y + a.altura > b.y
  );
}
