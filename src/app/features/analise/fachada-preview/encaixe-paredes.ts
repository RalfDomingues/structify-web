import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import {
  limitarRetanguloNaFace,
  posicionarRetanguloForaDasReservas,
} from '../casa/geometria-parede-adicional';

interface OrigemParedeNaFace {
  eixo: 'X' | 'Z';
  inicioX: number;
  inicioZ: number;
  espessura: number;
  limiteMin: number;
  limiteMax: number;
  reservas: { inicio: number; fim: number }[];
  pilares: { inicio: number; fim: number }[];
  sobreParedeOriginal: boolean;
}

export function centralizarNoPilarEstreito(
  valor: number,
  espessura: number,
  pilares: { inicio: number; fim: number }[],
): number {
  const pilar = pilares.find(
    (faixa) => faixa.fim - faixa.inicio < espessura && valor >= faixa.inicio && valor <= faixa.fim,
  );
  return pilar ? (pilar.inicio + pilar.fim) / 2 : valor;
}

export function resolverOrigemParedeNaFace(
  valor: number,
  gesto: OrigemParedeNaFace,
  modelo: {
    comprimentoParede: number;
    espessuraMetros: number;
    profundidadeLajeMetros: number;
    lajeConfigurada: boolean;
  },
  paredes: ParedeAdicionalProjeto[],
  aplicarEncaixe = false,
): { valor: number; guia: string } {
  const espessura = Math.max(0.08, modelo.espessuraMetros);
  const profundidade = Math.max(0.1, modelo.profundidadeLajeMetros);
  const laje =
    modelo.lajeConfigurada && gesto.eixo === 'X'
      ? alinharOrigemParedeNaLaje(valor, gesto.inicioX, gesto.espessura, {
          inicioX: -espessura / 2,
          fimX: modelo.comprimentoParede + espessura / 2,
          inicioZ: espessura / 2 - profundidade,
        })
      : null;
  const encaixe =
    encaixarOrigemParede(
      valor,
      gesto.eixo,
      gesto.eixo === 'X' ? gesto.inicioX : gesto.inicioZ,
      paredes,
    ) ?? alinharOrigemProjetada(valor, gesto.eixo, paredes);
  const limitar = (candidato: number) =>
    gesto.sobreParedeOriginal || gesto.reservas.length > 0
      ? (posicionarRetanguloForaDasReservas(
          centralizarNoPilarEstreito(candidato, gesto.espessura, gesto.pilares),
          gesto.espessura,
          gesto.limiteMin,
          gesto.limiteMax,
          gesto.reservas,
        ) ?? (gesto.eixo === 'X' ? gesto.inicioZ : gesto.inicioX))
      : limitarRetanguloNaFace(candidato, gesto.espessura, gesto.limiteMin, gesto.limiteMax);
  const alvo = laje ?? encaixe?.valor;
  const candidatoLivre = aplicarEncaixe
    ? gesto.sobreParedeOriginal
      ? Math.round(valor * 100) / 100
      : Math.round(valor / 0.25) * 0.25
    : valor;
  const limitado = limitar(aplicarEncaixe && alvo != null ? alvo : candidatoLivre);
  const alvoAcessivel = alvo != null && Math.abs(limitar(alvo) - alvo) < 0.001;
  const ajustePorAbertura = gesto.reservas.length > 0 && Math.abs(limitar(valor) - valor) > 0.001;
  const guia = ajustePorAbertura
    ? 'Posição ajustada para manter o apoio fora de uma abertura.'
    : laje !== null && alvoAcessivel
      ? 'Origem alinhada à borda da laje.'
      : encaixe && alvoAcessivel
        ? `Origem alinhada à parede ${encaixe.alvo}.`
        : '';
  return { valor: limitado, guia };
}

interface TrechoParede {
  eixo: 'X' | 'Z';
  inicioX: number;
  inicioZ: number;
  fimX: number;
  fimZ: number;
  espessura: number;
}

/** Alinha faces de paredes paralelas sem alterar seu comprimento ou orientação. */
export function encaixarDeslocamentoParedeAdicional(
  parede: ParedeAdicionalProjeto,
  deltaX: number,
  deltaZ: number,
  outras: ParedeAdicionalProjeto[],
  principal?: { comprimento: number; espessura: number },
  tolerancia = 0.22,
): { deltaX: number; deltaZ: number; guia: string } {
  type Alvo = {
    id: number | 'principal';
    eixo: 'X' | 'Z';
    inicioX: number;
    inicioZ: number;
    fimX: number;
    fimZ: number;
    espessura: number;
  };
  const alvos: Alvo[] = outras
    .filter((outra) => outra.id !== parede.id)
    .map((outra) => ({
      id: outra.id,
      eixo: outra.eixo,
      inicioX: outra.inicioX,
      inicioZ: outra.inicioZ,
      fimX: outra.fimX,
      fimZ: outra.fimZ,
      espessura: outra.espessura,
    }));
  if (principal)
    alvos.push({
      id: 'principal',
      eixo: 'Z',
      inicioX: 0,
      inicioZ: 0,
      fimX: principal.comprimento,
      fimZ: 0,
      espessura: principal.espessura,
    });

  const variavel = (eixo: 'X' | 'Z') => (eixo === 'X' ? 'z' : 'x');
  const coordenada = (ponto: { x: number; z: number }, eixo: 'x' | 'z') => ponto[eixo];
  const inicioOriginal = { x: parede.inicioX, z: parede.inicioZ };
  const fimOriginal = { x: parede.fimX, z: parede.fimZ };
  const transladar = (ponto: { x: number; z: number }) => ({
    x: ponto.x + deltaX,
    z: ponto.z + deltaZ,
  });
  const inicioAtual = transladar(inicioOriginal);
  const fimAtual = transladar(fimOriginal);
  const eixoLongitudinal = variavel(parede.eixo);
  const eixoFixo = eixoLongitudinal === 'x' ? 'z' : 'x';
  const deslocamentoFixo = eixoFixo === 'x' ? deltaX : deltaZ;
  const deslocamentoLongitudinal = eixoLongitudinal === 'x' ? deltaX : deltaZ;
  const fixo = coordenada(inicioOriginal, eixoFixo) + deslocamentoFixo;
  const menor = Math.min(
    coordenada(inicioOriginal, eixoLongitudinal) + deslocamentoLongitudinal,
    coordenada(fimOriginal, eixoLongitudinal) + deslocamentoLongitudinal,
  );
  const maior = Math.max(
    coordenada(inicioOriginal, eixoLongitudinal) + deslocamentoLongitudinal,
    coordenada(fimOriginal, eixoLongitudinal) + deslocamentoLongitudinal,
  );
  const candidatos: Array<{ deltaX: number; deltaZ: number; distancia: number; guia: string }> = [];
  const adicionarCandidato = (
    pontoAtual: { x: number; z: number },
    pontoAlvo: { x: number; z: number },
    guia: string,
  ) => {
    const ajusteX = pontoAlvo.x - pontoAtual.x;
    const ajusteZ = pontoAlvo.z - pontoAtual.z;
    const distancia = Math.hypot(ajusteX, ajusteZ);
    if (distancia <= tolerancia)
      candidatos.push({ deltaX: deltaX + ajusteX, deltaZ: deltaZ + ajusteZ, distancia, guia });
  };
  const nomeAlvo = (id: Alvo['id']) => (id === 'principal' ? 'parede principal' : `parede ${id}`);

  for (const alvo of alvos) {
    const eixoAlvoLongitudinal = variavel(alvo.eixo);
    const eixoAlvoFixo = eixoAlvoLongitudinal === 'x' ? 'z' : 'x';
    const inicioAlvo = { x: alvo.inicioX, z: alvo.inicioZ };
    const fimAlvo = { x: alvo.fimX, z: alvo.fimZ };
    if (alvo.eixo === parede.eixo) {
      const inicioAlvoLongo = coordenada(inicioAlvo, eixoLongitudinal);
      const fimAlvoLongo = coordenada(fimAlvo, eixoLongitudinal);
      const sobreposicao =
        Math.min(maior, Math.max(inicioAlvoLongo, fimAlvoLongo)) -
        Math.max(menor, Math.min(inicioAlvoLongo, fimAlvoLongo));
      if (sobreposicao > 0) {
        const centroAlvo = coordenada(inicioAlvo, eixoFixo);
        const meiaEspessura = (parede.espessura + alvo.espessura) / 2;
        for (const face of [centroAlvo - meiaEspessura, centroAlvo + meiaEspessura]) {
          const ajuste = face - fixo;
          if (Math.abs(ajuste) <= tolerancia) {
            candidatos.push({
              deltaX: deltaX + (eixoFixo === 'x' ? ajuste : 0),
              deltaZ: deltaZ + (eixoFixo === 'z' ? ajuste : 0),
              distancia: Math.abs(ajuste),
              guia: `Face alinhada à ${nomeAlvo(alvo.id)}.`,
            });
          }
        }
      }

      // Uma parede retirada do encontro pode voltar por qualquer uma das pontas.
      for (const pontoAtual of [inicioAtual, fimAtual]) {
        for (const pontoAlvo of [inicioAlvo, fimAlvo]) {
          adicionarCandidato(pontoAtual, pontoAlvo, `Ponta alinhada à ${nomeAlvo(alvo.id)}.`);
        }
      }
      continue;
    }

    // Uma ponta transversal volta a encaixar na face da parede hospedeira.
    for (const [pontoAtual, sentidoSaida] of [
      [
        inicioAtual,
        -Math.sign(
          coordenada(fimOriginal, eixoLongitudinal) - coordenada(inicioOriginal, eixoLongitudinal),
        ),
      ],
      [
        fimAtual,
        Math.sign(
          coordenada(fimOriginal, eixoLongitudinal) - coordenada(inicioOriginal, eixoLongitudinal),
        ),
      ],
    ] as const) {
      const inicioAlvoLongo = coordenada(inicioAlvo, eixoAlvoLongitudinal);
      const fimAlvoLongo = coordenada(fimAlvo, eixoAlvoLongitudinal);
      const minimo = Math.min(inicioAlvoLongo, fimAlvoLongo);
      const maximo = Math.max(inicioAlvoLongo, fimAlvoLongo);
      const longitudinalAtual = coordenada(pontoAtual, eixoAlvoLongitudinal);
      const longitudinalAlvo = Math.max(minimo, Math.min(maximo, longitudinalAtual));
      if (Math.abs(longitudinalAtual - longitudinalAlvo) > tolerancia) continue;
      const normalAlvo = coordenada(inicioAlvo, eixoAlvoFixo) - (sentidoSaida * alvo.espessura) / 2;
      const pontoAlvo = {
        ...pontoAtual,
        [eixoAlvoLongitudinal]: longitudinalAlvo,
        [eixoAlvoFixo]: normalAlvo,
      };
      adicionarCandidato(pontoAtual, pontoAlvo, `Encaixe com a ${nomeAlvo(alvo.id)}.`);
    }
  }

  const melhor = candidatos.sort((a, b) => a.distancia - b.distancia)[0];
  return melhor
    ? { deltaX: melhor.deltaX, deltaZ: melhor.deltaZ, guia: melhor.guia }
    : { deltaX, deltaZ, guia: '' };
}

/** Alinha o ponto inicial com o eixo de uma parede perpendicular já desenhada. */
export function encaixarOrigemParede(
  valor: number,
  eixoDaFace: 'X' | 'Z',
  coordenadaFixa: number,
  outras: ParedeAdicionalProjeto[],
  tolerancia = 0.22,
): { valor: number; alvo: number } | null {
  const eixoProcurado = eixoDaFace === 'X' ? 'Z' : 'X';
  const candidatas = outras
    .filter((parede) => parede.eixo === eixoProcurado)
    .filter((parede) => {
      const inicio = eixoDaFace === 'X' ? parede.inicioX : parede.inicioZ;
      const fim = eixoDaFace === 'X' ? parede.fimX : parede.fimZ;
      return (
        coordenadaFixa >= Math.min(inicio, fim) - tolerancia &&
        coordenadaFixa <= Math.max(inicio, fim) + tolerancia
      );
    })
    .map((parede) => ({
      valor: eixoDaFace === 'X' ? parede.inicioZ : parede.inicioX,
      alvo: parede.id,
    }));
  const melhor = candidatas.sort(
    (a, b) => Math.abs(a.valor - valor) - Math.abs(b.valor - valor),
  )[0];
  return melhor && Math.abs(melhor.valor - valor) <= tolerancia ? melhor : null;
}

/** Projeta o eixo de uma parede perpendicular sem exigir que os sólidos já se encontrem. */
export function alinharOrigemProjetada(
  valor: number,
  eixoDaFace: 'X' | 'Z',
  outras: ParedeAdicionalProjeto[],
  tolerancia = 0.22,
): { valor: number; alvo: number } | null {
  const candidata = outras
    .filter((parede) => parede.eixo !== eixoDaFace)
    .map((parede) => ({
      valor: eixoDaFace === 'X' ? parede.inicioZ : parede.inicioX,
      alvo: parede.id,
    }))
    .filter((parede) => Math.abs(parede.valor - valor) <= tolerancia)
    .sort((a, b) => Math.abs(a.valor - valor) - Math.abs(b.valor - valor))[0];
  return candidata ?? null;
}

/** Alinha o topo de uma parede à face inferior da laje quando ela está próxima. */
export function encaixarAlturaParedeNaLaje(
  altura: number,
  baseY: number,
  nivelInferiorLaje: number,
  tolerancia = 0.22,
): number | null {
  const alturaAlvo = nivelInferiorLaje - baseY;
  return alturaAlvo >= 0.5 && Math.abs(altura - alturaAlvo) <= tolerancia ? alturaAlvo : null;
}

/** Alinha a ponta da parede transversal à borda da laje na direção da profundidade. */
export function alinharProfundidadeParedeNaLaje(
  parede: ParedeAdicionalProjeto,
  comprimento: number,
  laje: { inicioX: number; fimX: number; inicioZ: number; fimZ: number },
  tolerancia = 0.22,
): number | null {
  if (
    parede.eixo !== 'X' ||
    parede.inicioX < laje.inicioX - parede.espessura / 2 ||
    parede.inicioX > laje.fimX + parede.espessura / 2
  )
    return null;
  const sentido = parede.sentido || Math.sign(parede.fimZ - parede.inicioZ) || 1;
  const borda = sentido < 0 ? laje.inicioZ : laje.fimZ;
  const comprimentoAlvo = (borda - parede.inicioZ) * sentido;
  return comprimentoAlvo >= 0.5 && Math.abs(comprimento - comprimentoAlvo) <= tolerancia
    ? comprimentoAlvo
    : null;
}

/** Encosta a face externa da parede dos fundos à borda distante da laje. */
export function alinharOrigemParedeNaLaje(
  valorZ: number,
  coordenadaX: number,
  espessuraParede: number,
  laje: { inicioX: number; fimX: number; inicioZ: number },
  tolerancia = 0.22,
): number | null {
  const eixoAlvo = laje.inicioZ + espessuraParede / 2;
  return coordenadaX >= laje.inicioX &&
    coordenadaX <= laje.fimX &&
    Math.abs(valorZ - eixoAlvo) <= tolerancia
    ? eixoAlvo
    : null;
}

/** Alinha a ponta de paredes paralelas mesmo antes de elas serem ligadas por outra parede. */
export function alinharExtremidadeParalela(
  parede: ParedeAdicionalProjeto,
  comprimento: number,
  outras: ParedeAdicionalProjeto[],
  tolerancia = 0.22,
): { comprimento: number; alvo: number } | null {
  const eixoX = parede.eixo === 'Z';
  const inicio = eixoX ? parede.inicioX : parede.inicioZ;
  const sentido = parede.sentido || Math.sign((eixoX ? parede.fimX : parede.fimZ) - inicio) || 1;
  const ponta = inicio + sentido * comprimento;
  const candidatas = outras
    .filter((outra) => outra.id !== parede.id && outra.eixo === parede.eixo)
    .flatMap((outra) =>
      [eixoX ? outra.inicioX : outra.inicioZ, eixoX ? outra.fimX : outra.fimZ].map(
        (coordenada) => ({
          comprimento: (coordenada - inicio) * sentido,
          distancia: Math.abs(coordenada - ponta),
          alvo: outra.id,
        }),
      ),
    )
    .filter((candidata) => candidata.comprimento >= 0.5 && candidata.distancia <= tolerancia)
    .sort((a, b) => a.distancia - b.distancia);
  const melhor = candidatas[0];
  return melhor ? { comprimento: melhor.comprimento, alvo: melhor.alvo } : null;
}

/** Alinha a ponta à linha projetada de outra parede, mesmo sem contato lateral. */
export function alinharExtremidadeProjetada(
  parede: ParedeAdicionalProjeto,
  comprimento: number,
  outras: ParedeAdicionalProjeto[],
  tolerancia = 0.22,
): { comprimento: number; alvo: number } | null {
  const eixoX = parede.eixo === 'Z';
  const inicio = eixoX ? parede.inicioX : parede.inicioZ;
  const sentido = parede.sentido || Math.sign((eixoX ? parede.fimX : parede.fimZ) - inicio) || 1;
  const ponta = inicio + sentido * comprimento;
  const candidata = outras
    .filter((outra) => outra.id !== parede.id && outra.eixo !== parede.eixo)
    .map((outra) => ({ coordenada: eixoX ? outra.inicioX : outra.inicioZ, alvo: outra.id }))
    .map(({ coordenada, alvo }) => ({
      comprimento: (coordenada - inicio) * sentido,
      distancia: Math.abs(coordenada - ponta),
      alvo,
    }))
    .filter((item) => item.comprimento >= 0.5 && item.distancia <= tolerancia)
    .sort((a, b) => a.distancia - b.distancia)[0];
  return candidata ? { comprimento: candidata.comprimento, alvo: candidata.alvo } : null;
}

export function alinharComprimentoParedePrincipal(
  comprimento: number,
  outras: ParedeAdicionalProjeto[],
  tolerancia = 0.22,
): number | null {
  return encaixarComprimentoParedePrincipal(comprimento, outras, tolerancia)?.alvo ?? null;
}

export function encaixarComprimentoParedePrincipal(
  comprimento: number,
  outras: ParedeAdicionalProjeto[],
  tolerancia = 0.22,
): { comprimento: number; alvo: number } | null {
  const candidata = outras
    .flatMap((parede) =>
      parede.eixo === 'X'
        ? [{ coordenada: parede.inicioX, id: parede.id }]
        : [
            { coordenada: parede.inicioX, id: parede.id },
            { coordenada: parede.fimX, id: parede.id },
          ],
    )
    .filter((item) => Math.abs(item.coordenada - comprimento) <= tolerancia)
    .sort((a, b) => Math.abs(a.coordenada - comprimento) - Math.abs(b.coordenada - comprimento))[0];
  return candidata ? { comprimento: candidata.coordenada, alvo: candidata.id } : null;
}

export function alinharAlturaParedePrincipal(
  altura: number,
  outras: ParedeAdicionalProjeto[],
  tolerancia = 0.22,
): number | null {
  return encaixarAlturaParedePrincipal(altura, outras, tolerancia)?.alvo ?? null;
}

export function encaixarAlturaParedePrincipal(
  altura: number,
  outras: ParedeAdicionalProjeto[],
  tolerancia = 0.22,
): { altura: number; alvo: number } | null {
  const candidata = outras
    .filter((parede) => Math.abs(parede.baseY + parede.altura - altura) <= tolerancia)
    .sort(
      (a, b) => Math.abs(a.baseY + a.altura - altura) - Math.abs(b.baseY + b.altura - altura),
    )[0];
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
  const sentido =
    parede.sentido || Math.sign((eixoVariavel === 'x' ? parede.fimX : parede.fimZ) - inicio) || 1;
  const ponta = inicio + sentido * comprimento;
  const alvos: { trecho: TrechoParede; id: 'principal' | number }[] = [
    {
      trecho: {
        eixo: 'Z',
        inicioX: 0,
        fimX: principal.comprimento,
        inicioZ: 0,
        fimZ: 0,
        espessura: principal.espessura,
      },
      id: 'principal',
    },
    ...outras
      .filter((item) => item.id !== parede.id)
      .map((item) => ({ trecho: item, id: item.id })),
  ];
  let melhor: { comprimento: number; alvo: 'principal' | number; distancia: number } | null = null;
  for (const { trecho, id } of alvos) {
    const outroVariavel = trecho.eixo === 'X' ? 'z' : 'x';
    let coordenadas: number[];
    if (outroVariavel !== eixoVariavel) {
      const min = Math.min(
        outroVariavel === 'x' ? trecho.inicioX : trecho.inicioZ,
        outroVariavel === 'x' ? trecho.fimX : trecho.fimZ,
      );
      const max = Math.max(
        outroVariavel === 'x' ? trecho.inicioX : trecho.inicioZ,
        outroVariavel === 'x' ? trecho.fimX : trecho.fimZ,
      );
      if (fixo < min - parede.espessura / 2 || fixo > max + parede.espessura / 2) continue;
      const eixoAlvo = eixoVariavel === 'x' ? trecho.inicioX : trecho.inicioZ;
      coordenadas = [eixoAlvo - (sentido * trecho.espessura) / 2];
    } else {
      const outroFixo = eixoVariavel === 'x' ? trecho.inicioZ : trecho.inicioX;
      if (Math.abs(fixo - outroFixo) > (parede.espessura + trecho.espessura) / 2) continue;
      coordenadas =
        eixoVariavel === 'x' ? [trecho.inicioX, trecho.fimX] : [trecho.inicioZ, trecho.fimZ];
    }
    for (const coordenada of coordenadas) {
      const novoComprimento = (coordenada - inicio) * sentido;
      const distancia = Math.abs(coordenada - ponta);
      if (
        novoComprimento < 0.5 ||
        distancia > tolerancia ||
        (melhor && distancia >= melhor.distancia)
      )
        continue;
      melhor = { comprimento: novoComprimento, alvo: id, distancia };
    }
  }
  return melhor ? { comprimento: melhor.comprimento, alvo: melhor.alvo } : null;
}

export interface EncaixeDimensoesParede {
  comprimento: number;
  altura: number;
  guiaComprimento: string;
  guiaAltura: string;
  bordaLajeAtiva: boolean;
  nivelLajeAtivo: boolean;
}

/** Usa a mesma prioridade de encaixe no guia durante o arraste e na confirmação. */
export function encaixarDimensoesParedeAdicional(
  parede: ParedeAdicionalProjeto,
  comprimento: number,
  altura: number,
  principal: { comprimento: number; espessura: number },
  outras: ParedeAdicionalProjeto[],
  laje: {
    inicioX: number;
    fimX: number;
    inicioZ: number;
    fimZ: number;
    nivelInferior: number;
  } | null,
): EncaixeDimensoesParede {
  const borda = laje ? alinharProfundidadeParedeNaLaje(parede, comprimento, laje) : null;
  const contato =
    borda === null ? encaixarExtremidadeParede(parede, comprimento, principal, outras, 0.28) : null;
  const alinhamento =
    borda === null && contato === null
      ? (alinharExtremidadeParalela(parede, comprimento, outras) ??
        alinharExtremidadeProjetada(parede, comprimento, outras))
      : null;
  const alturaLaje = laje
    ? encaixarAlturaParedeNaLaje(altura, parede.baseY, laje.nivelInferior)
    : null;
  const alturaOutraParede =
    alturaLaje === null
      ? outras
          .filter(
            (outra) =>
              outra.id !== parede.id &&
              Math.abs(outra.baseY + outra.altura - (parede.baseY + altura)) <= 0.22 &&
              outra.baseY + outra.altura - parede.baseY >= 0.5,
          )
          .sort(
            (a, b) =>
              Math.abs(a.baseY + a.altura - (parede.baseY + altura)) -
              Math.abs(b.baseY + b.altura - (parede.baseY + altura)),
          )[0]
      : undefined;
  const alturaParede = alturaOutraParede
    ? alturaOutraParede.baseY + alturaOutraParede.altura - parede.baseY
    : null;
  return {
    comprimento: borda ?? contato?.comprimento ?? alinhamento?.comprimento ?? comprimento,
    altura: alturaLaje ?? alturaParede ?? altura,
    guiaComprimento:
      borda !== null
        ? ''
        : contato
          ? `Encaixe com a ${contato.alvo === 'principal' ? 'parede principal' : `parede ${contato.alvo}`} ao soltar.`
          : alinhamento
            ? `Ponta alinhada à parede ${alinhamento.alvo}.`
            : '',
    guiaAltura: alturaOutraParede ? `Topo alinhado à parede ${alturaOutraParede.id}.` : '',
    bordaLajeAtiva: borda !== null,
    nivelLajeAtivo: alturaLaje !== null,
  };
}
