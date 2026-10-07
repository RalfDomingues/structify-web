import type { ParedeCasaProjeto, SnapshotCasaProjeto, SnapshotParedeProjeto } from '../../../core/api/perfis-locais.service';
import { converterDeMetros, converterParaMetros, type UnidadeComprimento } from '../../../shared/unidades/comprimento';

const IDS = ['frente', 'direita', 'fundos', 'esquerda'] as const;

function comprimentoMetros(parede: ParedeCasaProjeto): number {
  const valor = parede.valores['comprimento'];
  const unidade = parede.valores['unidadeComprimento'] as UnidadeComprimento;
  return typeof valor === 'number' ? converterParaMetros(valor, unidade) : 0;
}

function comComprimento(parede: ParedeCasaProjeto, metros: number): ParedeCasaProjeto {
  const unidade = parede.valores['unidadeComprimento'] as UnidadeComprimento;
  const viga = parede.valores['viga'];
  const lajeConcreto = parede.valores['codigoMaterial'] !== 'TABUA_E_MATA_JUNTA'
    && viga !== null && typeof viga === 'object' && !Array.isArray(viga)
    && (viga as Record<string, unknown>)['larguraLaje'] != null;
  return { ...parede, valores: { ...parede.valores,
    comprimento: converterDeMetros(metros, unidade),
    ...(lajeConcreto ? { viga: { ...(viga as Record<string, unknown>), comprimentoLaje: metros,
      unidadeComprimentoLaje: 'm' } } : {}),
  } };
}

export function criarCasaRetangular(paredeInicial: SnapshotParedeProjeto, profundidade: number): SnapshotCasaProjeto {
  const comprimento = paredeInicial.valores['comprimento'];
  const unidade = paredeInicial.valores['unidadeComprimento'] as UnidadeComprimento;
  const largura = typeof comprimento === 'number' ? converterParaMetros(comprimento, unidade) : 0;
  if (!Number.isFinite(largura) || largura <= 0 || !Number.isFinite(profundidade) || profundidade <= 0)
    throw new Error('Informe um comprimento de parede e uma profundidade positivos.');

  const paredes = IDS.map((id, indice): ParedeCasaProjeto => {
    const valores = structuredClone(paredeInicial.valores);
    valores['comprimento'] = converterDeMetros(indice % 2 === 0 ? largura : profundidade, unidade);
    return {
      id, origemX: 0, origemZ: 0, orientacao: (indice * 90) as ParedeCasaProjeto['orientacao'],
      valores, aberturas: indice === 0 ? structuredClone(paredeInicial.aberturas) : [],
    };
  });
  return posicionarCasaRetangular({ schemaVersion: 2, paredeAtivaId: 'frente', paredes });
}

export function posicionarCasaRetangular(casa: SnapshotCasaProjeto, paredeAlteradaId?: string): SnapshotCasaProjeto {
  const frente = casa.paredes.find(parede => parede.id === 'frente');
  const direita = casa.paredes.find(parede => parede.id === 'direita');
  const fundos = casa.paredes.find(parede => parede.id === 'fundos');
  const esquerda = casa.paredes.find(parede => parede.id === 'esquerda');
  if (!frente || !direita || !fundos || !esquerda) return casa;
  const largura = comprimentoMetros(paredeAlteradaId === 'fundos' ? fundos : frente);
  const profundidade = comprimentoMetros(paredeAlteradaId === 'esquerda' ? esquerda : direita);
  if (largura <= 0 || profundidade <= 0) return casa;
  const dimensoes = new Map<string, { comprimento: number; x: number; z: number }>([
    ['frente', { comprimento: largura, x: 0, z: 0 }],
    ['direita', { comprimento: profundidade, x: largura, z: 0 }],
    ['fundos', { comprimento: largura, x: largura, z: profundidade }],
    ['esquerda', { comprimento: profundidade, x: 0, z: profundidade }],
  ]);
  return { ...casa, paredes: casa.paredes.map(parede => {
    const dimensao = dimensoes.get(parede.id);
    return dimensao ? { ...comComprimento(parede, dimensao.comprimento),
      origemX: dimensao.x, origemZ: dimensao.z } : parede;
  }) };
}

export function atualizarParedeCasa(casa: SnapshotCasaProjeto, parede: ParedeCasaProjeto): SnapshotCasaProjeto {
  return posicionarCasaRetangular({ ...casa,
    paredes: casa.paredes.map(atual => atual.id === parede.id ? parede : atual) }, parede.id);
}

export function aberturasVisiveisDaParede(parede: ParedeCasaProjeto): Array<{
  largura: number; altura: number; centro: number; base: number;
}> {
  const comprimento = comprimentoMetros(parede);
  const alturaParede = typeof parede.valores['altura'] === 'number'
    ? converterParaMetros(parede.valores['altura'],
      parede.valores['unidadeAltura'] as UnidadeComprimento) : 0;
  const medidas = parede.aberturas.map(abertura => {
    const medir = (campo: string, unidade: string): number => {
      const valor = abertura[campo];
      return typeof valor === 'number'
        ? converterParaMetros(valor, (abertura[unidade] ?? 'm') as UnidadeComprimento) : 0;
    };
    return { abertura, largura: medir('largura', 'unidadeLargura'),
      altura: medir('altura', 'unidadeAltura') };
  });
  const larguraOcupada = medidas.reduce((total, medida) => total + medida.largura, 0);
  const espaco = Math.max(0, comprimento - larguraOcupada) / (medidas.length + 1);
  let cursor = espaco;
  return medidas.map(({ abertura, largura, altura }) => {
    const centro = typeof abertura['centroHorizontal'] === 'number'
      ? abertura['centroHorizontal'] : cursor + largura / 2;
    cursor += largura + espaco;
    const distancia = abertura['distanciaPiso'];
    const base = abertura['tipo'] === 'PORTA' ? 0 : typeof distancia === 'number'
      ? converterParaMetros(distancia,
        (abertura['unidadeDistanciaPiso'] ?? 'm') as UnidadeComprimento)
      : Math.max(0, (alturaParede - altura) / 2);
    return { largura, altura, centro, base };
  });
}
