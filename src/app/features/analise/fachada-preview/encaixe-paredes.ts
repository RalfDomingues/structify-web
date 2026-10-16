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

/** Projeta o eixo de uma parede perpendicular sem exigir que os sólidos já se encontrem. */
export function alinharOrigemProjetada(
  valor: number, eixoDaFace: 'X' | 'Z', outras: ParedeAdicionalProjeto[], tolerancia = 0.22,
): { valor: number; alvo: number } | null {
  const candidata = outras.filter(parede => parede.eixo !== eixoDaFace)
    .map(parede => ({ valor: eixoDaFace === 'X' ? parede.inicioZ : parede.inicioX, alvo: parede.id }))
    .filter(parede => Math.abs(parede.valor - valor) <= tolerancia)
    .sort((a, b) => Math.abs(a.valor - valor) - Math.abs(b.valor - valor))[0];
  return candidata ?? null;
}

/** Alinha o topo de uma parede à face inferior da laje quando ela está próxima. */
export function encaixarAlturaParedeNaLaje(
  altura: number, baseY: number, nivelInferiorLaje: number, tolerancia = 0.22,
): number | null {
  const alturaAlvo = nivelInferiorLaje - baseY;
  return alturaAlvo >= 0.5 && Math.abs(altura - alturaAlvo) <= tolerancia ? alturaAlvo : null;
}

/** Alinha a ponta da parede transversal à borda da laje na direção da profundidade. */
export function alinharProfundidadeParedeNaLaje(
  parede: ParedeAdicionalProjeto, comprimento: number,
  laje: { inicioX: number; fimX: number; inicioZ: number; fimZ: number },
  tolerancia = 0.22,
): number | null {
  if (parede.eixo !== 'X' || parede.inicioX < laje.inicioX - parede.espessura / 2
    || parede.inicioX > laje.fimX + parede.espessura / 2) return null;
  const sentido = parede.sentido || Math.sign(parede.fimZ - parede.inicioZ) || 1;
  const borda = sentido < 0 ? laje.inicioZ : laje.fimZ;
  const comprimentoAlvo = (borda - parede.inicioZ) * sentido;
  return comprimentoAlvo >= 0.5 && Math.abs(comprimento - comprimentoAlvo) <= tolerancia
    ? comprimentoAlvo : null;
}

/** Encosta a face externa da parede dos fundos à borda distante da laje. */
export function alinharOrigemParedeNaLaje(
  valorZ: number, coordenadaX: number, espessuraParede: number,
  laje: { inicioX: number; fimX: number; inicioZ: number },
  tolerancia = 0.22,
): number | null {
  const eixoAlvo = laje.inicioZ + espessuraParede / 2;
  return coordenadaX >= laje.inicioX && coordenadaX <= laje.fimX
    && Math.abs(valorZ - eixoAlvo) <= tolerancia ? eixoAlvo : null;
}

/** Alinha a ponta de paredes paralelas mesmo antes de elas serem ligadas por outra parede. */
export function alinharExtremidadeParalela(
  parede: ParedeAdicionalProjeto, comprimento: number, outras: ParedeAdicionalProjeto[],
  tolerancia = 0.22,
): { comprimento: number; alvo: number } | null {
  const eixoX = parede.eixo === 'Z';
  const inicio = eixoX ? parede.inicioX : parede.inicioZ;
  const sentido = parede.sentido || Math.sign((eixoX ? parede.fimX : parede.fimZ) - inicio) || 1;
  const ponta = inicio + sentido * comprimento;
  const candidatas = outras.filter(outra => outra.id !== parede.id && outra.eixo === parede.eixo)
    .flatMap(outra => [eixoX ? outra.inicioX : outra.inicioZ, eixoX ? outra.fimX : outra.fimZ]
      .map(coordenada => ({ comprimento: (coordenada - inicio) * sentido,
        distancia: Math.abs(coordenada - ponta), alvo: outra.id })))
    .filter(candidata => candidata.comprimento >= 0.5 && candidata.distancia <= tolerancia)
    .sort((a, b) => a.distancia - b.distancia);
  const melhor = candidatas[0];
  return melhor ? { comprimento: melhor.comprimento, alvo: melhor.alvo } : null;
}

/** Alinha a ponta à linha projetada de outra parede, mesmo sem contato lateral. */
export function alinharExtremidadeProjetada(
  parede: ParedeAdicionalProjeto, comprimento: number, outras: ParedeAdicionalProjeto[],
  tolerancia = 0.22,
): { comprimento: number; alvo: number } | null {
  const eixoX = parede.eixo === 'Z';
  const inicio = eixoX ? parede.inicioX : parede.inicioZ;
  const sentido = parede.sentido || Math.sign((eixoX ? parede.fimX : parede.fimZ) - inicio) || 1;
  const ponta = inicio + sentido * comprimento;
  const candidata = outras.filter(outra => outra.id !== parede.id && outra.eixo !== parede.eixo)
    .map(outra => ({ coordenada: eixoX ? outra.inicioX : outra.inicioZ, alvo: outra.id }))
    .map(({ coordenada, alvo }) => ({ comprimento: (coordenada - inicio) * sentido,
      distancia: Math.abs(coordenada - ponta), alvo }))
    .filter(item => item.comprimento >= 0.5 && item.distancia <= tolerancia)
    .sort((a, b) => a.distancia - b.distancia)[0];
  return candidata ? { comprimento: candidata.comprimento, alvo: candidata.alvo } : null;
}

export function alinharComprimentoParedePrincipal(
  comprimento: number, outras: ParedeAdicionalProjeto[], tolerancia = 0.22,
): number | null {
  return encaixarComprimentoParedePrincipal(comprimento, outras, tolerancia)?.alvo ?? null;
}

export function encaixarComprimentoParedePrincipal(
  comprimento: number, outras: ParedeAdicionalProjeto[], tolerancia = 0.22,
): { comprimento: number; alvo: number } | null {
  const candidata = outras.flatMap(parede => parede.eixo === 'X'
    ? [{ coordenada: parede.inicioX, id: parede.id }]
    : [{ coordenada: parede.inicioX, id: parede.id }, { coordenada: parede.fimX, id: parede.id }])
    .filter(item => Math.abs(item.coordenada - comprimento) <= tolerancia)
    .sort((a, b) => Math.abs(a.coordenada - comprimento) - Math.abs(b.coordenada - comprimento))[0];
  return candidata ? { comprimento: candidata.coordenada, alvo: candidata.id } : null;
}

export function alinharAlturaParedePrincipal(
  altura: number, outras: ParedeAdicionalProjeto[], tolerancia = 0.22,
): number | null {
  return encaixarAlturaParedePrincipal(altura, outras, tolerancia)?.alvo ?? null;
}

export function encaixarAlturaParedePrincipal(
  altura: number, outras: ParedeAdicionalProjeto[], tolerancia = 0.22,
): { altura: number; alvo: number } | null {
  const candidata = outras.filter(parede => Math.abs(parede.baseY + parede.altura - altura) <= tolerancia)
    .sort((a, b) => Math.abs(a.baseY + a.altura - altura) - Math.abs(b.baseY + b.altura - altura))[0];
  return candidata ? { altura: candidata.baseY + candidata.altura, alvo: candidata.id } : null;
}

/** Ajusta a ponta móvel à face de outra parede quando ela entra na zona de atração. */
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
      if (fixo < min - parede.espessura / 2 || fixo > max + parede.espessura / 2) continue;
      const eixoAlvo = eixoVariavel === 'x' ? trecho.inicioX : trecho.inicioZ;
      coordenadas = [eixoAlvo - sentido * trecho.espessura / 2];
    } else {
      const outroFixo = eixoVariavel === 'x' ? trecho.inicioZ : trecho.inicioX;
      if (Math.abs(fixo - outroFixo) > (parede.espessura + trecho.espessura) / 2) continue;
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
