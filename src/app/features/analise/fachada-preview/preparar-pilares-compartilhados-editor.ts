import type { ModeloFachadaPreview } from './projetar-fachada';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import {
  comprimentoParedeAdicional,
  contextoAberturasParedeAdicional,
} from '../casa/geometria-parede-adicional';
import {
  pilarNoPlano,
  pilaresCoincidentes,
  type PilarNoPlano,
} from '../../exploracao/modelo-cena/pilares-compartilhados';
import { secaoPilarNaPlanta } from '../../exploracao/modelo-cena/recortes-laje';
import { pilarCobreVisualmenteEditor } from './geometria-pilares-adicionais-editor';
import {
  apoiosPorEncontrosGeometricos,
  type SegmentoParede,
} from '../casa/apoios-encontros-paredes';

export interface FaixaPilarEditor {
  inicio: number;
  fim: number;
}
export interface EncontroPilarEditor {
  x: number;
  z: number;
  base: number;
  altura: number;
  secao: number;
}
export interface PilaresAdicionaisEditor {
  faixas: FaixaPilarEditor[];
  compartilhados: Set<number>;
}
export interface PreparacaoPilaresCompartilhadosEditor {
  faixasPrincipais: FaixaPilarEditor[];
  indicesPrincipaisCompartilhados: Set<number>;
  configuracoesAdicionais: Map<number, PilaresAdicionaisEditor>;
  encontros: EncontroPilarEditor[];
}

export interface FaixasPilaresCompartilhadosEditor {
  principal: FaixaPilarEditor[];
  adicionais: Map<number, FaixaPilarEditor[]>;
}

/** Extrai as faixas físicas dos pilares posicionados para validar aberturas. */
export function faixasPilaresCompartilhadosEditor(
  modelo: ModeloFachadaPreview,
  paredes: ParedeAdicionalProjeto[],
  posicaoPilarAdicional: (parede: ParedeAdicionalProjeto, faixa: FaixaPilarEditor) => PilarNoPlano,
): FaixasPilaresCompartilhadosEditor {
  const preparacao = prepararPilaresCompartilhadosEditor(modelo, paredes, posicaoPilarAdicional);
  const faixasPrincipaisOriginais = preparacao.faixasPrincipais;
  const faixasAdicionais = new Map<number, FaixaPilarEditor[]>();
  for (const [indiceParede, parede] of paredes.entries()) {
    const configuracao = preparacao.configuracoesAdicionais.get(parede.id);
    if (!configuracao) continue;
    const existentes = faixasPrincipaisOriginais.map((faixa) =>
      pilarNoPlano({
        x: faixa.inicio,
        y: 0,
        z: -modelo.espessuraMetros / 2,
        comprimento: faixa.fim - faixa.inicio,
        altura: modelo.alturaParede,
        profundidade: modelo.espessuraMetros,
        esquematica: false,
      }),
    );
    for (const anterior of paredes.slice(0, indiceParede)) {
      for (const faixa of contextoAberturasParedeAdicional(anterior).faixasPilares)
        existentes.push(posicaoPilarAdicional(anterior, faixa));
    }
    const comprimento = comprimentoParedeAdicional(parede);
    faixasAdicionais.set(
      parede.id,
      configuracao.faixas.filter((faixa, indice) => {
        // Apoios marcados como compartilhados são representados pela malha do encontro.
        // Os demais totalmente cobertos por um pilar existente não são físicos nesta parede.
        if (configuracao.compartilhados.has(indice)) return true;
        const candidato = posicaoPilarAdicional(parede, faixa);
        return !existentes.some((existente) => pilarCobreVisualmenteEditor(existente, candidato));
      }).map((faixa) => ({
        inicio: Math.max(0, faixa.inicio),
        fim: Math.min(comprimento, faixa.fim),
      })),
    );
  }
  return {
    principal: preparacao.faixasPrincipais.map((faixa) => ({ ...faixa })),
    adicionais: faixasAdicionais,
  };
}

/** Calcula apoios coincidentes entre a fachada principal e as paredes adicionais. */
export function prepararPilaresCompartilhadosEditor(
  modelo: ModeloFachadaPreview,
  paredes: ParedeAdicionalProjeto[],
  posicaoPilarAdicional: (parede: ParedeAdicionalProjeto, faixa: FaixaPilarEditor) => PilarNoPlano,
): PreparacaoPilaresCompartilhadosEditor {
  const principais = modelo.pilares.map((pilar) => {
    const inicio = (parseFloat(pilar.estilo['left']) / 100) * modelo.comprimentoParede;
    const largura = (parseFloat(pilar.estilo['width']) / 100) * modelo.comprimentoParede;
    return { inicio, fim: inicio + largura };
  });
  const adicionais = paredes.map((parede) => ({
    parede,
    faixas: contextoAberturasParedeAdicional(parede).faixasPilares.map((faixa) => ({ ...faixa })),
  }));
  const segmentos: SegmentoParede[] = [
    {
      id: null,
      eixo: 'Z',
      fixo: 0,
      inicio: 0,
      fim: modelo.comprimentoParede,
      base: 0,
      topo: modelo.alturaParede,
      estrutural: modelo.pilarConfigurado,
      espessura: modelo.espessuraMetros,
    },
    ...paredes.map((parede) => ({
      id: parede.id,
      eixo: parede.eixo,
      fixo: parede.eixo === 'X' ? parede.inicioX : parede.inicioZ,
      inicio: parede.eixo === 'X' ? parede.inicioZ : parede.inicioX,
      fim: parede.eixo === 'X' ? parede.fimZ : parede.fimX,
      base: parede.baseY,
      topo: parede.baseY + parede.altura,
      espessura: parede.espessura,
      estrutural:
        (parede.valores?.['pilar'] as { incluir?: boolean } | undefined)?.incluir === true,
    })),
  ];
  const encontrosPropostos = apoiosPorEncontrosGeometricos(segmentos);
  const redistribuir = (faixas: FaixaPilarEditor[], comprimento: number, apoios?: number[]) => {
    if (!apoios?.length || faixas.length < 2) return faixas.map((faixa) => ({ ...faixa }));
    const largura = faixas[0].fim - faixas[0].inicio;
    return [
      { inicio: 0, fim: largura },
      ...apoios.map((centro) => ({ inicio: centro - largura / 2, fim: centro + largura / 2 })),
      { inicio: comprimento - largura, fim: comprimento },
    ];
  };
  const faixasPrincipais = redistribuir(
    principais,
    modelo.comprimentoParede,
    encontrosPropostos.get(null),
  );
  const indicesPrincipaisCompartilhados = new Set<number>();
  const configuracoesAdicionais = new Map<number, PilaresAdicionaisEditor>(
    adicionais.map(({ parede, faixas }) => [
      parede.id,
      {
        faixas: redistribuir(
          faixas,
          comprimentoParedeAdicional(parede),
          encontrosPropostos.get(parede.id),
        ),
        compartilhados: new Set<number>(),
      },
    ]),
  );
  const encontros: EncontroPilarEditor[] = [];

  type Extremidade = {
    id: number | null;
    parede?: ParedeAdicionalProjeto;
    lado: 'INICIO' | 'FIM';
    x: number;
    z: number;
    base: number;
    altura: number;
    comprimento: number;
    faixas: FaixaPilarEditor[];
    principal: boolean;
  };
  const extremidades: Extremidade[] = [
    {
      id: null,
      lado: 'INICIO',
      x: 0,
      z: 0,
      base: 0,
      altura: modelo.alturaParede,
      comprimento: modelo.comprimentoParede,
      faixas: faixasPrincipais,
      principal: true,
    },
    {
      id: null,
      lado: 'FIM',
      x: modelo.comprimentoParede,
      z: 0,
      base: 0,
      altura: modelo.alturaParede,
      comprimento: modelo.comprimentoParede,
      faixas: faixasPrincipais,
      principal: true,
    },
    ...adicionais.flatMap(({ parede }) => {
      const faixas = configuracoesAdicionais.get(parede.id)!.faixas;
      return [
        {
          id: parede.id,
          parede,
          lado: 'INICIO' as const,
          x: parede.inicioX,
          z: parede.inicioZ,
          base: parede.baseY,
          altura: parede.altura,
          comprimento: comprimentoParedeAdicional(parede),
          faixas,
          principal: false,
        },
        {
          id: parede.id,
          parede,
          lado: 'FIM' as const,
          x: parede.fimX,
          z: parede.fimZ,
          base: parede.baseY,
          altura: parede.altura,
          comprimento: comprimentoParedeAdicional(parede),
          faixas,
          principal: false,
        },
      ];
    }),
  ];
  const extremidadeComPilar = (ext: Extremidade) =>
    ext.faixas
      .map((faixa, indice) => ({ faixa, indice }))
      .filter(({ faixa }) =>
        ext.lado === 'INICIO' ? faixa.inicio <= 0.015 : faixa.fim >= ext.comprimento - 0.015,
      );
  const processados = new Set<string>();
  for (let i = 0; i < extremidades.length; i++) {
    for (let j = i + 1; j < extremidades.length; j++) {
      const a = extremidades[i],
        b = extremidades[j];
      if (
        a.id === b.id ||
        Math.hypot(a.x - b.x, a.z - b.z) > 0.015 ||
        Math.min(a.base + a.altura, b.base + b.altura) <= Math.max(a.base, b.base) + 0.015
      )
        continue;
      const pa = extremidadeComPilar(a)[0],
        pb = extremidadeComPilar(b)[0];
      if (!pa || !pb) continue;
      const chave = `${a.x.toFixed(3)}:${a.z.toFixed(3)}:${Math.max(pa.faixa.fim - pa.faixa.inicio, pb.faixa.fim - pb.faixa.inicio).toFixed(3)}`;
      if (processados.has(chave)) continue;
      processados.add(chave);
      const secao = Math.max(
        pa.faixa.fim - pa.faixa.inicio,
        pb.faixa.fim - pb.faixa.inicio,
        modelo.espessuraMetros,
        a.parede?.espessura ?? 0,
        b.parede?.espessura ?? 0,
      );
      const substituir = (ext: Extremidade, apoio: { faixa: FaixaPilarEditor; indice: number }) => {
        const inicio = ext.lado === 'INICIO' ? -secao / 2 : ext.comprimento - secao / 2;
        ext.faixas[apoio.indice] = { inicio, fim: inicio + secao };
        if (ext.principal) indicesPrincipaisCompartilhados.add(apoio.indice);
        else {
          const configuracao = configuracoesAdicionais.get(ext.id!)!;
          configuracao.faixas[apoio.indice] = { inicio, fim: inicio + secao };
          configuracao.compartilhados.add(apoio.indice);
        }
      };
      substituir(a, pa);
      substituir(b, pb);
      const base = Math.min(a.base, b.base);
      encontros.push({
        x: (a.x + b.x) / 2,
        z: (a.z + b.z) / 2,
        base,
        altura: Math.max(a.base + a.altura, b.base + b.altura) - base,
        secao,
      });
    }
  }

  // Encontro em T: a ponta da divisória deve ser recortada pela metade da
  // seção do pilar já presente no meio da outra parede, não pela seção inteira.
  const pilaresInternos: Array<{
    id: number | null;
    indice: number;
    plano: PilarNoPlano;
    secao: number;
  }> = [
    ...faixasPrincipais.flatMap((faixa, indice) =>
      faixa.inicio > 0.015 &&
      faixa.fim < modelo.comprimentoParede - 0.015 &&
      !encontrosPropostos
        .get(null)
        ?.some((centro) => Math.abs(centro - (faixa.inicio + faixa.fim) / 2) <= 0.015)
        ? [
            {
              id: null,
              indice,
              plano: pilarNoPlano({
                x: faixa.inicio,
                y: 0,
                z: -Math.max(modelo.espessuraMetros, faixa.fim - faixa.inicio) / 2,
                comprimento: faixa.fim - faixa.inicio,
                altura: modelo.alturaParede,
                profundidade: Math.max(modelo.espessuraMetros, faixa.fim - faixa.inicio),
                esquematica: false,
              }),
              secao: faixa.fim - faixa.inicio,
            },
          ]
        : [],
    ),
    ...adicionais.flatMap(({ parede }) => {
      const configuracao = configuracoesAdicionais.get(parede.id)!;
      const comprimento = comprimentoParedeAdicional(parede);
      return configuracao.faixas.flatMap((faixa, indice) =>
        faixa.inicio > 0.015 &&
        faixa.fim < comprimento - 0.015 &&
        !encontrosPropostos
          .get(parede.id)
          ?.some((centro) => Math.abs(centro - (faixa.inicio + faixa.fim) / 2) <= 0.015)
          ? [
              {
                id: parede.id,
                indice,
                plano: posicaoPilarAdicional(parede, faixa),
                secao: faixa.fim - faixa.inicio,
              },
            ]
          : [],
      );
    }),
  ];
  for (const { parede } of adicionais) {
    const configuracao = configuracoesAdicionais.get(parede.id)!;
    const comprimento = comprimentoParedeAdicional(parede);
    for (const lado of ['INICIO', 'FIM'] as const) {
      const indice = configuracao.faixas.findIndex((faixa) =>
        lado === 'INICIO' ? faixa.inicio <= 0.015 : faixa.fim >= comprimento - 0.015,
      );
      if (indice < 0 || configuracao.compartilhados.has(indice)) continue;
      const faixa = configuracao.faixas[indice];
      const plano = posicaoPilarAdicional(parede, faixa);
      const encontroX = lado === 'INICIO' ? parede.inicioX : parede.fimX;
      const encontroZ = lado === 'INICIO' ? parede.inicioZ : parede.fimZ;
      const encontro = pilaresInternos.find(
        (item) =>
          item.id !== parede.id &&
          Math.hypot(item.plano.x - encontroX, item.plano.z - encontroZ) <= 0.015 &&
          pilaresCoincidentes(item.plano, plano),
      );
      if (!encontro) continue;
      const secao = Math.max(encontro.secao, faixa.fim - faixa.inicio, parede.espessura);
      const inicio = lado === 'INICIO' ? -secao / 2 : comprimento - secao / 2;
      configuracao.faixas[indice] = { inicio, fim: inicio + secao };
      configuracao.compartilhados.add(indice);
      if (encontro.id === null) indicesPrincipaisCompartilhados.add(encontro.indice);
      else configuracoesAdicionais.get(encontro.id)?.compartilhados.add(encontro.indice);
      const base = Math.min(parede.baseY, encontro.plano.base);
      encontros.push({
        x: encontroX,
        z: encontroZ,
        base,
        altura: Math.max(parede.baseY + parede.altura, encontro.plano.topo) - base,
        secao,
      });
    }
  }

  // Um pilar no fim de uma parede transversal precisa ficar visível no plano
  // da parede que o recebe. Sem esse encontro explícito, a coluna da divisória
  // fica escondida dentro da parede hospedeira no editor, embora a análise a
  // reconheça como apoio intermediário.
  const hospedeiras: Array<{
    id: number | null;
    eixo: 'X' | 'Z';
    inicioX: number;
    inicioZ: number;
    fimX: number;
    fimZ: number;
    base: number;
    altura: number;
    espessura: number;
    faixas: FaixaPilarEditor[];
    compartilhados: Set<number>;
  }> = [
    {
      id: null,
      eixo: 'Z',
      inicioX: 0,
      inicioZ: 0,
      fimX: modelo.comprimentoParede,
      fimZ: 0,
      base: 0,
      altura: modelo.alturaParede,
      espessura: modelo.espessuraMetros,
      faixas: faixasPrincipais,
      compartilhados: indicesPrincipaisCompartilhados,
    },
    ...paredes.map((parede) => ({
      id: parede.id,
      eixo: parede.eixo,
      inicioX: parede.inicioX,
      inicioZ: parede.inicioZ,
      fimX: parede.fimX,
      fimZ: parede.fimZ,
      base: parede.baseY,
      altura: parede.altura,
      espessura: parede.espessura,
      faixas: configuracoesAdicionais.get(parede.id)!.faixas,
      compartilhados: configuracoesAdicionais.get(parede.id)!.compartilhados,
    })),
  ];
  for (const { parede } of adicionais) {
    const configuracao = configuracoesAdicionais.get(parede.id)!;
    const comprimento = comprimentoParedeAdicional(parede);
    for (const lado of ['INICIO', 'FIM'] as const) {
      const indice = configuracao.faixas.findIndex((faixa) =>
        lado === 'INICIO' ? faixa.inicio <= 0.015 : faixa.fim >= comprimento - 0.015,
      );
      if (indice < 0 || configuracao.compartilhados.has(indice)) continue;
      const x = lado === 'INICIO' ? parede.inicioX : parede.fimX;
      const z = lado === 'INICIO' ? parede.inicioZ : parede.fimZ;
      const suporte = posicaoPilarAdicional(parede, configuracao.faixas[indice]);
      const hospedeira = hospedeiras.find((candidata) => {
        if (
          candidata.id === parede.id ||
          candidata.eixo === parede.eixo ||
          Math.min(candidata.base + candidata.altura, parede.baseY + parede.altura) <=
            Math.max(candidata.base, parede.baseY) + 0.015
        )
          return false;
        const comprimentoHospedeira =
          candidata.eixo === 'X'
            ? Math.abs(candidata.fimZ - candidata.inicioZ)
            : Math.abs(candidata.fimX - candidata.inicioX);
        const longitudinal = candidata.eixo === 'X' ? z : x;
        const inicioLongitudinal = candidata.eixo === 'X' ? candidata.inicioZ : candidata.inicioX;
        const fimLongitudinal = candidata.eixo === 'X' ? candidata.fimZ : candidata.fimX;
        const sentido = Math.sign(fimLongitudinal - inicioLongitudinal) || 1;
        const posicao = (longitudinal - inicioLongitudinal) * sentido;
        if (posicao <= 0.015 || posicao >= comprimentoHospedeira - 0.015) return false;
        const distanciaTransversal =
          candidata.eixo === 'X'
            ? Math.abs(x - candidata.inicioX)
            : Math.abs(z - candidata.inicioZ);
        if (distanciaTransversal > (candidata.espessura + parede.espessura) / 2 + 0.015)
          return false;
        // A coincidência parcial não substitui o volume do apoio transversal.
        return !pilaresInternos.some(
          (pilar) =>
            pilar.id === candidata.id &&
            pilaresCoincidentes(pilar.plano, suporte) &&
            !pilarCobreVisualmenteEditor(pilar.plano, suporte),
        );
      });
      if (!hospedeira) continue;
      const xEncontro = hospedeira.eixo === 'X' ? hospedeira.inicioX : x;
      const zEncontro = hospedeira.eixo === 'X' ? z : hospedeira.inicioZ;
      let secao = Math.max(
        suporte.larguraX,
        suporte.larguraZ,
        parede.espessura,
        hospedeira.espessura,
        ...hospedeira.faixas.map((faixa) => faixa.fim - faixa.inicio),
      );
      const comprimentoHospedeira =
        hospedeira.eixo === 'X'
          ? Math.abs(hospedeira.fimZ - hospedeira.inicioZ)
          : Math.abs(hospedeira.fimX - hospedeira.inicioX);
      const coordenadaLongitudinal = hospedeira.eixo === 'X' ? z : x;
      const coordenadaInicial = hospedeira.eixo === 'X' ? hospedeira.inicioZ : hospedeira.inicioX;
      const sentidoHospedeira =
        Math.sign(
          hospedeira.eixo === 'X'
            ? hospedeira.fimZ - hospedeira.inicioZ
            : hospedeira.fimX - hospedeira.inicioX,
        ) || 1;
      const centroFaixaHospedeira =
        (coordenadaLongitudinal - coordenadaInicial) * sentidoHospedeira;
      const inicioHospedeira = centroFaixaHospedeira - secao / 2;
      const fimHospedeira = centroFaixaHospedeira + secao / 2;
      const indiceFaixaHospedeira = hospedeira.faixas.findIndex(
        (faixa) => faixa.inicio <= inicioHospedeira + 0.015 && faixa.fim >= fimHospedeira - 0.015,
      );
      // O pilar global substitui a alvenaria no seu volume. Recortar também a
      // parede hospedeira evita duas superfícies ocupando o mesmo espaço (z-fighting).
      // Reaproveita a faixa existente quando possível; caso contrário, registra
      // uma faixa estrutural compartilhada para a malha da hospedeira.
      if (indiceFaixaHospedeira >= 0) {
        hospedeira.compartilhados.add(indiceFaixaHospedeira);
      } else if (
        centroFaixaHospedeira > 0.015 &&
        centroFaixaHospedeira < comprimentoHospedeira - 0.015
      ) {
        hospedeira.faixas.push({ inicio: inicioHospedeira, fim: fimHospedeira });
        hospedeira.compartilhados.add(hospedeira.faixas.length - 1);
      }
      const inicioFaixa = lado === 'INICIO' ? -secao / 2 : comprimento - secao / 2;
      configuracao.faixas[indice] = { inicio: inicioFaixa, fim: inicioFaixa + secao };
      configuracao.compartilhados.add(indice);
      const existente = encontros.find(
        (encontro) => Math.hypot(encontro.x - xEncontro, encontro.z - zEncontro) <= 0.015,
      );
      if (existente) {
        existente.secao = Math.max(existente.secao, secao);
        const topoExistente = existente.base + existente.altura;
        existente.base = Math.min(existente.base, parede.baseY, hospedeira.base);
        existente.altura =
          Math.max(
            topoExistente,
            parede.baseY + parede.altura,
            hospedeira.base + hospedeira.altura,
          ) - existente.base;
      } else {
        const base = Math.min(parede.baseY, hospedeira.base);
        encontros.push({
          x: xEncontro,
          z: zEncontro,
          base,
          altura:
            Math.max(parede.baseY + parede.altura, hospedeira.base + hospedeira.altura) - base,
          secao,
        });
      }
    }
  }
  return { faixasPrincipais, indicesPrincipaisCompartilhados, configuracoesAdicionais, encontros };
}

/** Retorna os recortes em planta dos pilares que atravessam a laje. */
export function secoesPilaresSobLajeEditor(
  modelo: ModeloFachadaPreview,
  paredes: ParedeAdicionalProjeto[],
  faixasPrincipais: FaixaPilarEditor[],
  configuracoesAdicionais: Map<number, PilaresAdicionaisEditor>,
  alturaLaje: number,
): ReturnType<typeof secaoPilarNaPlanta>[] {
  const t = modelo.espessuraMetros;
  const pilares: PilarNoPlano[] = faixasPrincipais.map((faixa) =>
    pilarNoPlano({
      x: faixa.inicio,
      y: 0,
      z: -t / 2,
      comprimento: faixa.fim - faixa.inicio,
      altura: modelo.alturaParede,
      profundidade: Math.max(t, faixa.fim - faixa.inicio),
      esquematica: false,
    }),
  );
  for (const parede of paredes) {
    const faixas =
      configuracoesAdicionais.get(parede.id)?.faixas ??
      contextoAberturasParedeAdicional(parede).faixasPilares;
    for (const faixa of faixas) {
      const secao = Math.max(parede.espessura, faixa.fim - faixa.inicio);
      pilares.push(
        pilarNoPlano(
          {
            x: faixa.inicio,
            y: parede.baseY,
            z: -secao / 2,
            comprimento: faixa.fim - faixa.inicio,
            altura: parede.altura,
            profundidade: secao,
            esquematica: false,
          },
          {
            x: parede.inicioX,
            z: parede.inicioZ,
            rotacaoY:
              parede.eixo === 'X'
                ? (-Math.sign(parede.fimZ - parede.inicioZ) * Math.PI) / 2
                : Math.sign(parede.fimX - parede.inicioX) < 0
                  ? Math.PI
                  : 0,
          },
        ),
      );
    }
  }
  // O recorte atravessa toda a espessura da laje. Pilar que termina sob o topo
  // não pode abrir um furo vertical completo acima dele.
  return pilares
    .filter(
      (pilar) =>
        pilar.topo >= alturaLaje + modelo.espessuraLajeMetros - 0.001 && pilar.base < alturaLaje,
    )
    .map((pilar) => secaoPilarNaPlanta(pilar));
}
