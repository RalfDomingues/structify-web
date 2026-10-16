import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';

interface TrechoParede {
  eixo: 'X' | 'Z';
  inicioX: number; inicioZ: number; fimX: number; fimZ: number;
  espessura: number;
}

/** Alinha o ponto inicial com o eixo de uma parede perpendicular já desenhada. */
export function encaixarOrigemParede(
  valor: number, eixoDaFace: 'X' | 'Z', coordenadaFixa: number, outras: ParedeAdicionalProjeto[],
  tolerancia = 0.22,
): { valor: number; alvo: number } | null {
  const eixoProcurado = eixoDaFace === 'X' ? 'Z' : 'X';
  const candidatas = outras.filter(parede => parede.eixo === eixoProcurado)
    .filter(parede => {
      const inicio = eixoDaFace === 'X' ? parede.inicioX : parede.inicioZ;
      const fim = eixoDaFace === 'X' ? parede.fimX : parede.fimZ;
      return coordenadaFixa >= Math.min(inicio, fim) - tolerancia
        && coordenadaFixa <= Math.max(inicio, fim) + tolerancia;
    })
    .map(parede => ({ valor: eixoDaFace === 'X' ? parede.inicioZ : parede.inicioX,
      alvo: parede.id }));
  const melhor = candidatas.sort((a, b) => Math.abs(a.valor - valor) - Math.abs(b.valor - valor))[0];
  return melhor && Math.abs(melhor.valor - valor) <= tolerancia ? melhor : null;
}

/** Alinha o topo de uma parede à face inferior da laje quando ela está próxima. */
export function encaixarAlturaParedeNaLaje(
  altura: number, baseY: number, nivelInferiorLaje: number, tolerancia = 0.22,
): number | null {
  const alturaAlvo = nivelInferiorLaje - baseY;
  return alturaAlvo >= 0.5 && Math.abs(altura - alturaAlvo) <= tolerancia ? alturaAlvo : null;
}

/** Ajusta a ponta móvel ao eixo de outra parede quando ela entra na zona de atração. */
export function encaixarExtremidadeParede(
  parede: ParedeAdicionalProjeto,
  comprimento: number,
  principal: { comprimento: number; espessura: number },
  outras: ParedeAdicionalProjeto[],
  tolerancia = 0.22,
): { comprimento: number; alvo: 'principal' | number } | null {
  const eixoVariavel = parede.eixo === 'X' ? 'z' : 'x';
  const inicio = eixoVariavel === 'x' ? parede.inicioX : parede.inicioZ;
  const fixo = eixoVariavel === 'x' ? parede.inicioZ : parede.inicioX;
  const sentido = parede.sentido || Math.sign((eixoVariavel === 'x'
    ? parede.fimX : parede.fimZ) - inicio) || 1;
  const ponta = inicio + sentido * comprimento;
  const alvos: { trecho: TrechoParede; id: 'principal' | number }[] = [
    { trecho: { eixo: 'Z', inicioX: 0, fimX: principal.comprimento,
      inicioZ: 0, fimZ: 0, espessura: principal.espessura }, id: 'principal' },
    ...outras.filter(item => item.id !== parede.id).map(item => ({ trecho: item, id: item.id })),
  ];
  let melhor: { comprimento: number; alvo: 'principal' | number; distancia: number } | null = null;
  for (const { trecho, id } of alvos) {
    const outroVariavel = trecho.eixo === 'X' ? 'z' : 'x';
    let coordenadas: number[];
    if (outroVariavel !== eixoVariavel) {
      const min = Math.min(outroVariavel === 'x' ? trecho.inicioX : trecho.inicioZ,
        outroVariavel === 'x' ? trecho.fimX : trecho.fimZ);
      const max = Math.max(outroVariavel === 'x' ? trecho.inicioX : trecho.inicioZ,
        outroVariavel === 'x' ? trecho.fimX : trecho.fimZ);
      if (fixo < min - tolerancia || fixo > max + tolerancia) continue;
      coordenadas = [eixoVariavel === 'x' ? trecho.inicioX : trecho.inicioZ];
    } else {
      const outroFixo = eixoVariavel === 'x' ? trecho.inicioZ : trecho.inicioX;
      if (Math.abs(fixo - outroFixo) > (parede.espessura + trecho.espessura) / 2 + tolerancia) continue;
      coordenadas = eixoVariavel === 'x'
        ? [trecho.inicioX, trecho.fimX] : [trecho.inicioZ, trecho.fimZ];
    }
    for (const coordenada of coordenadas) {
      const novoComprimento = (coordenada - inicio) * sentido;
      const distancia = Math.abs(coordenada - ponta);
      if (novoComprimento < 0.5 || distancia > tolerancia || (melhor && distancia >= melhor.distancia)) continue;
      melhor = { comprimento: novoComprimento, alvo: id, distancia };
    }
  }
  return melhor ? { comprimento: melhor.comprimento, alvo: melhor.alvo } : null;
}
