import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import { converterParaMetros, type UnidadeComprimento } from '../../../shared/unidades/comprimento';
import { criarContextoGeometriaAberturas } from '../geometria-aberturas/operacoes-aberturas';
import { criarRetanguloAbertura, aberturaDentroDaParede, aberturasEntramEmConflito,
  limitarPosicaoAbertura, reservaConflitaComFaixas, reservarElementosLocais,
  type ContextoGeometriaAberturas } from '../geometria-aberturas/geometria-aberturas';

export interface AberturaParedeAdicional {
  indiceControle: number;
  tipo: 'PORTA' | 'JANELA';
  largura: number;
  altura: number;
  centroHorizontal: number;
  distanciaPiso: number;
}

export function aberturasParedeAdicional(parede: ParedeAdicionalProjeto): AberturaParedeAdicional[] {
  const comprimento = parede.eixo === 'X'
    ? Math.abs(parede.fimZ - parede.inicioZ) : Math.abs(parede.fimX - parede.inicioX);
  const medida = (valor: unknown, unidade: unknown): number =>
    typeof valor === 'number' && Number.isFinite(valor)
      ? converterParaMetros(valor, (unidade === 'cm' || unidade === 'mm' ? unidade : 'm') as UnidadeComprimento)
      : NaN;
  const candidatas = (parede.aberturas ?? []).map((abertura, indiceControle) => ({
    indiceControle,
    tipo: abertura['tipo'],
    largura: medida(abertura['largura'], abertura['unidadeLargura']),
    altura: medida(abertura['altura'], abertura['unidadeAltura']),
    centro: abertura['centroHorizontal'],
    distancia: abertura['distanciaPiso'],
    unidadeDistancia: abertura['unidadeDistanciaPiso'],
  })).filter(abertura => (abertura.tipo === 'PORTA' || abertura.tipo === 'JANELA')
    && abertura.largura > 0 && abertura.altura > 0);
  const larguraOcupada = candidatas.reduce((total, abertura) => total + abertura.largura, 0);
  const intervalo = Math.max(0, comprimento - larguraOcupada) / (candidatas.length + 1);
  let cursor = intervalo;
  return candidatas.map(abertura => {
    const centroPadrao = cursor + abertura.largura / 2;
    cursor += abertura.largura + intervalo;
    return { indiceControle: abertura.indiceControle,
      tipo: abertura.tipo as 'PORTA' | 'JANELA', largura: abertura.largura,
      altura: abertura.altura,
      centroHorizontal: typeof abertura.centro === 'number' ? abertura.centro : centroPadrao,
      distanciaPiso: abertura.tipo === 'PORTA' ? 0 : typeof abertura.distancia === 'number'
        ? medida(abertura.distancia, abertura.unidadeDistancia)
        : Math.max(0, (parede.altura - abertura.altura) / 2) };
  });
}

export function contextoAberturasParedeAdicional(parede: ParedeAdicionalProjeto) {
  const pilar = parede.valores?.['pilar'] as Record<string, unknown> | undefined;
  const comprimento = parede.eixo === 'X'
    ? Math.abs(parede.fimZ - parede.inicioZ) : Math.abs(parede.fimX - parede.inicioX);
  return criarContextoGeometriaAberturas({
    comprimento, unidadeComprimento: 'm', altura: parede.altura, unidadeAltura: 'm',
    lajeConfigurada: false, espessuraLaje: null, unidadeEspessuraLaje: 'cm',
    madeira: parede.valores?.['codigoMaterial'] === 'TABUA_E_MATA_JUNTA',
    pilarConfigurado: pilar?.['incluir'] === true,
    menorDimensaoPilar: typeof pilar?.['menorDimensao'] === 'number' ? pilar['menorDimensao'] : null,
    unidadeMenorDimensaoPilar: pilar?.['unidadeMenorDimensao'] === 'm'
      || pilar?.['unidadeMenorDimensao'] === 'mm' ? pilar['unidadeMenorDimensao'] : 'cm',
  });
}

export function reservaAberturaParedeAdicional(
  abertura: AberturaParedeAdicional, contexto: ContextoGeometriaAberturas,
) {
  return reservarElementosLocais(criarRetanguloAbertura(abertura.indiceControle,
    abertura, abertura.centroHorizontal, abertura.distanciaPiso), contexto.alvenaria);
}

export function posicaoValidaParedeAdicional(
  parede: ParedeAdicionalProjeto, indice: number, centro: number, base: number,
  dimensoes?: { largura: number; altura: number },
): { centro: number; base: number } | null {
  const aberturas = aberturasParedeAdicional(parede);
  const atual = aberturas.find(abertura => abertura.indiceControle === indice);
  if (!atual) return null;
  const contexto = contextoAberturasParedeAdicional(parede);
  const abertura = { ...atual, ...dimensoes };
  if (abertura.largura <= 0 || abertura.altura <= 0) return null;
  const posicao = limitarPosicaoAbertura(abertura, centro, base, contexto);
  const retangulo = criarRetanguloAbertura(indice, abertura, posicao.centro, posicao.base);
  if (!aberturaDentroDaParede(retangulo, contexto)
    || reservaConflitaComFaixas(retangulo, contexto)
    || aberturas.some(outra => outra.indiceControle !== indice
      && aberturasEntramEmConflito(retangulo,
        criarRetanguloAbertura(outra.indiceControle, outra,
          outra.centroHorizontal, outra.distanciaPiso), contexto.alvenaria))) return null;
  return { centro: posicao.centro, base: posicao.base };
}

export function pilarInicialCompartilhado(
  parede: ParedeAdicionalProjeto, comprimentoPrincipal: number, espessuraPrincipal: number,
  faixasPilaresPrincipais: { inicio: number; fim: number }[],
): boolean {
  if (parede.eixo !== 'X') return false;
  const dentroDaFace = Math.abs(parede.inicioZ) <= espessuraPrincipal / 2 + 0.015;
  const dentroDoComprimento = parede.inicioX >= 0 && parede.inicioX <= comprimentoPrincipal;
  return dentroDaFace && dentroDoComprimento
    && faixasPilaresPrincipais.some(faixa => parede.inicioX >= faixa.inicio - 0.015
      && parede.inicioX <= faixa.fim + 0.015);
}

export function rebasearParedesAposPromocao(
  promovida: ParedeAdicionalProjeto, restantes: ParedeAdicionalProjeto[],
): ParedeAdicionalProjeto[] {
  // A parede promovida passa a começar em (0, 0) e a seguir o eixo X positivo.
  const direcaoX = promovida.eixo === 'Z' ? Math.sign(promovida.fimX - promovida.inicioX) : 0;
  const direcaoZ = promovida.eixo === 'X' ? Math.sign(promovida.fimZ - promovida.inicioZ) : 0;
  const coordenada = (x: number, z: number) => {
    const dx = x - promovida.inicioX;
    const dz = z - promovida.inicioZ;
    return { x: Number((dx * direcaoX + dz * direcaoZ).toFixed(6)),
      z: Number((-dx * direcaoZ + dz * direcaoX).toFixed(6)) };
  };
  return restantes.map(parede => {
    const inicio = coordenada(parede.inicioX, parede.inicioZ);
    const fim = coordenada(parede.fimX, parede.fimZ);
    const eixo = Math.abs(fim.x - inicio.x) >= Math.abs(fim.z - inicio.z) ? 'Z' : 'X';
    const sentido = Math.sign(eixo === 'Z' ? fim.x - inicio.x : fim.z - inicio.z) as -1 | 1;
    return { ...parede, eixo, inicioX: inicio.x, inicioZ: inicio.z,
      fimX: fim.x, fimZ: fim.z, baseY: parede.baseY - promovida.baseY, sentido };
  });
}

export function trechoSobLaje(
  parede: ParedeAdicionalProjeto, comprimentoPrincipal: number, espessuraPrincipal: number,
  profundidadeLaje: number, espessuraLaje: number,
): { inicio: number; fim: number; altura: number } | null {
  if (profundidadeLaje <= 0 || espessuraLaje <= 0) return null;
  const comprimento = parede.eixo === 'X'
    ? Math.abs(parede.fimZ - parede.inicioZ) : Math.abs(parede.fimX - parede.inicioX);
  const direcao = parede.eixo === 'X'
    ? Math.sign(parede.fimZ - parede.inicioZ) : Math.sign(parede.fimX - parede.inicioX);
  const coordInicio = parede.eixo === 'X' ? parede.inicioZ : parede.inicioX;
  const coordMin = parede.eixo === 'X' ? -espessuraPrincipal / 2 - profundidadeLaje : 0;
  const coordMax = parede.eixo === 'X' ? -espessuraPrincipal / 2 : comprimentoPrincipal;
  const coordenadaFixa = parede.eixo === 'X' ? parede.inicioX : parede.inicioZ;
  const fixaMin = parede.eixo === 'X' ? 0 : -espessuraPrincipal / 2 - profundidadeLaje;
  const fixaMax = parede.eixo === 'X' ? comprimentoPrincipal : -espessuraPrincipal / 2;
  if (coordenadaFixa + parede.espessura / 2 <= fixaMin
    || coordenadaFixa - parede.espessura / 2 >= fixaMax) return null;
  const a = (coordMin - coordInicio) * direcao;
  const b = (coordMax - coordInicio) * direcao;
  const inicio = Math.max(0, Math.min(a, b));
  const fim = Math.min(comprimento, Math.max(a, b));
  // A parede entra 1 cm na laje. Esse pequeno transpasse evita uma linha de
  // luz no contato, preservando a altura total da parede.
  const espessuraRecorte = Math.min(espessuraLaje, parede.altura);
  const alturaContato = Math.max(0.001, espessuraRecorte - Math.min(0.01, espessuraRecorte / 2));
  return fim > inicio ? { inicio, fim, altura: alturaContato } : null;
}

export function projetarParedePerpendicular(
  eixoDaFace: 'X' | 'Z', inicioX: number, inicioZ: number,
  sentido: -1 | 1, comprimento: number,
): { eixo: 'X' | 'Z'; fimX: number; fimZ: number } {
  return eixoDaFace === 'X'
    ? { eixo: 'Z', fimX: inicioX + sentido * comprimento, fimZ: inicioZ }
    : { eixo: 'X', fimX: inicioX, fimZ: inicioZ + sentido * comprimento };
}

export function limitarRetanguloNaFace(
  centro: number, espessura: number, minimo: number, maximo: number,
): number {
  if (maximo - minimo <= espessura) return (minimo + maximo) / 2;
  return Math.max(minimo + espessura / 2, Math.min(maximo - espessura / 2, centro));
}

export function posicionarRetanguloForaDasReservas(
  centro: number, espessura: number, minimo: number, maximo: number,
  reservas: { inicio: number; fim: number }[],
): number | null {
  const metade = espessura / 2;
  const primeiroCentro = minimo + metade;
  const ultimoCentro = maximo - metade;
  if (primeiroCentro > ultimoCentro) return null;
  const proibidas = reservas
    .map(({ inicio, fim }) => ({ inicio: inicio - metade, fim: fim + metade }))
    .filter(({ inicio, fim }) => fim > primeiroCentro && inicio < ultimoCentro)
    .sort((a, b) => a.inicio - b.inicio);
  const livres: { inicio: number; fim: number }[] = [];
  let cursor = primeiroCentro;
  for (const faixa of proibidas) {
    if (faixa.inicio >= cursor) livres.push({ inicio: cursor, fim: Math.min(faixa.inicio, ultimoCentro) });
    cursor = Math.max(cursor, faixa.fim);
    if (cursor > ultimoCentro) break;
  }
  if (cursor <= ultimoCentro)
    livres.push({ inicio: cursor, fim: ultimoCentro });
  if (!livres.length) return null;
  return livres.reduce((melhor, faixa) => {
    const candidato = Math.max(faixa.inicio, Math.min(faixa.fim, centro));
    return Math.abs(candidato - centro) < Math.abs(melhor - centro) ? candidato : melhor;
  }, Math.max(livres[0].inicio, Math.min(livres[0].fim, centro)));
}

export function coordenadaFaceParede(espessuraParede: number, normalZ: number): number {
  return (normalZ >= 0 ? 1 : -1) * espessuraParede / 2;
}
