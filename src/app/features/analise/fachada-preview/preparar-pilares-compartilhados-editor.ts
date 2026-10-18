import type { ModeloFachadaPreview } from './projetar-fachada';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import { comprimentoParedeAdicional, contextoAberturasParedeAdicional } from '../casa/geometria-parede-adicional';
import { pilarNoPlano, pilaresCoincidentes, type PilarNoPlano } from '../../exploracao/modelo-cena/pilares-compartilhados';
import { secaoPilarNaPlanta } from '../../exploracao/modelo-cena/recortes-laje';

export interface FaixaPilarEditor { inicio: number; fim: number; }
export interface EncontroPilarEditor {
  x: number; z: number; base: number; altura: number; secao: number;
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

/** Calcula apoios coincidentes entre a fachada principal e as paredes adicionais. */
export function prepararPilaresCompartilhadosEditor(
  modelo: ModeloFachadaPreview,
  paredes: ParedeAdicionalProjeto[],
  posicaoPilarAdicional: (parede: ParedeAdicionalProjeto, faixa: FaixaPilarEditor) => PilarNoPlano,
): PreparacaoPilaresCompartilhadosEditor {
  const principais = modelo.pilares.map(pilar => {
    const inicio = parseFloat(pilar.estilo['left']) / 100 * modelo.comprimentoParede;
    const largura = parseFloat(pilar.estilo['width']) / 100 * modelo.comprimentoParede;
    return { inicio, fim: inicio + largura };
  });
  const adicionais = paredes.map(parede => ({ parede,
    faixas: contextoAberturasParedeAdicional(parede).faixasPilares.map(faixa => ({ ...faixa })) }));
  const faixasPrincipais = principais.map(faixa => ({ ...faixa }));
  const indicesPrincipaisCompartilhados = new Set<number>();
  const configuracoesAdicionais = new Map<number, PilaresAdicionaisEditor>(adicionais.map(({ parede, faixas }) =>
    [parede.id, { faixas: faixas.map(faixa => ({ ...faixa })), compartilhados: new Set<number>() }]));
  const encontros: EncontroPilarEditor[] = [];

  type Extremidade = { id: number | null; parede?: ParedeAdicionalProjeto; lado: 'INICIO' | 'FIM';
    x: number; z: number; base: number; altura: number; comprimento: number;
    faixas: FaixaPilarEditor[]; principal: boolean };
  const extremidades: Extremidade[] = [
    { id: null, lado: 'INICIO', x: 0, z: 0, base: 0, altura: modelo.alturaParede,
      comprimento: modelo.comprimentoParede, faixas: faixasPrincipais, principal: true },
    { id: null, lado: 'FIM', x: modelo.comprimentoParede, z: 0, base: 0, altura: modelo.alturaParede,
      comprimento: modelo.comprimentoParede, faixas: faixasPrincipais, principal: true },
    ...adicionais.flatMap(({ parede, faixas }) => [
      { id: parede.id, parede, lado: 'INICIO' as const, x: parede.inicioX, z: parede.inicioZ,
        base: parede.baseY, altura: parede.altura, comprimento: comprimentoParedeAdicional(parede),
        faixas, principal: false },
      { id: parede.id, parede, lado: 'FIM' as const, x: parede.fimX, z: parede.fimZ,
        base: parede.baseY, altura: parede.altura, comprimento: comprimentoParedeAdicional(parede),
        faixas, principal: false },
    ]),
  ];
  const extremidadeComPilar = (ext: Extremidade) => ext.faixas.map((faixa, indice) => ({ faixa, indice }))
    .filter(({ faixa }) => ext.lado === 'INICIO' ? faixa.inicio <= 0.015 : faixa.fim >= ext.comprimento - 0.015);
  const processados = new Set<string>();
  for (let i = 0; i < extremidades.length; i++) {
    for (let j = i + 1; j < extremidades.length; j++) {
      const a = extremidades[i], b = extremidades[j];
      if (a.id === b.id || Math.hypot(a.x - b.x, a.z - b.z) > 0.015
        || Math.min(a.base + a.altura, b.base + b.altura) <= Math.max(a.base, b.base) + 0.015) continue;
      const pa = extremidadeComPilar(a)[0], pb = extremidadeComPilar(b)[0];
      if (!pa || !pb) continue;
      const chave = `${a.x.toFixed(3)}:${a.z.toFixed(3)}:${Math.max(pa.faixa.fim - pa.faixa.inicio, pb.faixa.fim - pb.faixa.inicio).toFixed(3)}`;
      if (processados.has(chave)) continue;
      processados.add(chave);
      const secao = Math.max(pa.faixa.fim - pa.faixa.inicio, pb.faixa.fim - pb.faixa.inicio,
        modelo.espessuraMetros, a.parede?.espessura ?? 0, b.parede?.espessura ?? 0);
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
      substituir(a, pa); substituir(b, pb);
      const base = Math.min(a.base, b.base);
      encontros.push({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2,
        base, altura: Math.max(a.base + a.altura, b.base + b.altura) - base, secao });
    }
  }

  // Encontro em T: a ponta da divisória deve ser recortada pela metade da
  // seção do pilar já presente no meio da outra parede, não pela seção inteira.
  const pilaresInternos: Array<{ id: number | null; plano: PilarNoPlano; secao: number }> = [
    ...faixasPrincipais.flatMap(faixa => faixa.inicio > 0.015
      && faixa.fim < modelo.comprimentoParede - 0.015 ? [{ id: null,
        plano: pilarNoPlano({ x: faixa.inicio, y: 0, z: -Math.max(modelo.espessuraMetros,
          faixa.fim - faixa.inicio) / 2, comprimento: faixa.fim - faixa.inicio,
          altura: modelo.alturaParede,
          profundidade: Math.max(modelo.espessuraMetros, faixa.fim - faixa.inicio), esquematica: false }),
        secao: faixa.fim - faixa.inicio }] : []),
    ...adicionais.flatMap(({ parede }) => {
      const configuracao = configuracoesAdicionais.get(parede.id)!;
      const comprimento = comprimentoParedeAdicional(parede);
      return configuracao.faixas.flatMap(faixa => faixa.inicio > 0.015
        && faixa.fim < comprimento - 0.015 ? [{ id: parede.id,
          plano: posicaoPilarAdicional(parede, faixa), secao: faixa.fim - faixa.inicio }] : []);
    }),
  ];
  for (const { parede } of adicionais) {
    const configuracao = configuracoesAdicionais.get(parede.id)!;
    const comprimento = comprimentoParedeAdicional(parede);
    for (const lado of ['INICIO', 'FIM'] as const) {
      const indice = configuracao.faixas.findIndex(faixa => lado === 'INICIO'
        ? faixa.inicio <= 0.015 : faixa.fim >= comprimento - 0.015);
      if (indice < 0 || configuracao.compartilhados.has(indice)) continue;
      const faixa = configuracao.faixas[indice];
      const plano = posicaoPilarAdicional(parede, faixa);
      const encontroX = lado === 'INICIO' ? parede.inicioX : parede.fimX;
      const encontroZ = lado === 'INICIO' ? parede.inicioZ : parede.fimZ;
      const encontro = pilaresInternos.find(item => item.id !== parede.id
        && Math.hypot(item.plano.x - encontroX, item.plano.z - encontroZ) <= 0.015
        && pilaresCoincidentes(item.plano, plano));
      if (!encontro) continue;
      const secao = Math.max(encontro.secao, faixa.fim - faixa.inicio, parede.espessura);
      const inicio = lado === 'INICIO' ? -secao / 2 : comprimento - secao / 2;
      configuracao.faixas[indice] = { inicio, fim: inicio + secao };
      configuracao.compartilhados.add(indice);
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
  const pilares: PilarNoPlano[] = faixasPrincipais.map(faixa => pilarNoPlano({
    x: faixa.inicio, y: 0, z: -t / 2, comprimento: faixa.fim - faixa.inicio,
    altura: modelo.alturaParede,
    profundidade: Math.max(t, faixa.fim - faixa.inicio), esquematica: false }));
  for (const parede of paredes) {
    const faixas = configuracoesAdicionais.get(parede.id)?.faixas
      ?? contextoAberturasParedeAdicional(parede).faixasPilares;
    for (const faixa of faixas) {
      const secao = Math.max(parede.espessura, faixa.fim - faixa.inicio);
      pilares.push(pilarNoPlano({ x: faixa.inicio, y: parede.baseY, z: -secao / 2,
        comprimento: faixa.fim - faixa.inicio, altura: parede.altura,
        profundidade: secao, esquematica: false }, {
        x: parede.inicioX, z: parede.inicioZ,
        rotacaoY: parede.eixo === 'X'
          ? -Math.sign(parede.fimZ - parede.inicioZ) * Math.PI / 2
          : Math.sign(parede.fimX - parede.inicioX) < 0 ? Math.PI : 0,
      }));
    }
  }
  // O recorte atravessa toda a espessura da laje. Pilar que termina sob o topo
  // não pode abrir um furo vertical completo acima dele.
  return pilares.filter(pilar => pilar.topo >= alturaLaje + modelo.espessuraLajeMetros - 0.001
    && pilar.base < alturaLaje)
    .map(pilar => secaoPilarNaPlanta(pilar));
}
