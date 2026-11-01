import type { MaterialDisponivel } from '../../../core/api/analise-geometrica.models';
import { converterParaMetros, type UnidadeComprimento } from '../../../shared/unidades/comprimento';
import { formatarNumeroResultado } from '../../../shared/formatacao/numero-resultado';

export function calcularAvisoEspessuraMaterial(
  materiais: MaterialDisponivel[],
  codigoMaterial: string | null,
  espessura: number | null,
  unidade: UnidadeComprimento | null,
): string {
  const material = materiais.find((item) => item.codigo === codigoMaterial);
  if (!material || espessura === null) return '';

  const espessuraMetros = converterParaMetros(espessura, unidade ?? 'cm');
  if (material.sistemaConstrutivo === 'TABUA_E_MATA_JUNTA') return '';
  const informadaCm = espessuraMetros * 100;
  const espessuraAdotada = obterEspessuraAlvenariaAdotada(
    materiais,
    codigoMaterial,
    espessuraMetros,
  );
  if (espessuraAdotada === null || Math.abs(espessuraMetros - espessuraAdotada) < 0.000001)
    return '';
  const referenciaCm = espessuraAdotada * 100;
  const categoriaVaoCm = [10, 15, 20].find((categoria) => categoria >= referenciaCm) ?? 20;
  return `Espessura informada: ${formatarNumeroResultado(informadaCm)} cm. Essa medida foge das espessuras construtivas documentadas; a composição SINAPI aplicada é uma aproximação. A análise e o modelo adotam ${formatarNumeroResultado(referenciaCm)} cm, a espessura SINAPI mais próxima disponível para este material. Vergas e contravergas usam a categoria de ${formatarNumeroResultado(categoriaVaoCm)} cm.`;
}

export function obterEspessuraAlvenariaAdotada(
  materiais: MaterialDisponivel[],
  codigoMaterial: string | null,
  espessuraMetros: number,
): number | null {
  const material = materiais.find((item) => item.codigo === codigoMaterial);
  const referencias = material?.espessurasReferenciaMetros;
  if (!referencias?.length || material?.sistemaConstrutivo === 'TABUA_E_MATA_JUNTA') return null;
  return [...referencias].sort((a, b) => {
    const distanciaA = Math.round(Math.abs(a - espessuraMetros) * 1_000_000_000);
    const distanciaB = Math.round(Math.abs(b - espessuraMetros) * 1_000_000_000);
    return distanciaA - distanciaB || b - a;
  })[0];
}

export function visualizacaoParedeValida(
  comprimento: number | null,
  altura: number | null,
): boolean {
  return (comprimento ?? 0) > 0 && (altura ?? 0) > 0;
}

export function calcularProporcaoVisualParede(
  comprimento: number | null,
  unidadeComprimento: UnidadeComprimento | null,
  altura: number | null,
  unidadeAltura: UnidadeComprimento | null,
): string {
  const comprimentoMetros = converterParaMetros(comprimento ?? 1, unidadeComprimento ?? 'm');
  const alturaMetros = converterParaMetros(altura ?? 1, unidadeAltura ?? 'm');
  return `${Math.max(comprimentoMetros, 0.1)} / ${Math.max(alturaMetros, 0.1)}`;
}

export function materialEhMadeira(codigo: string | null): boolean {
  return codigo === 'TABUA_E_MATA_JUNTA';
}

export function materialEhConcreto(codigo: string | null): boolean {
  return codigo === 'BLOCO_CONCRETO';
}

export function nomeMaterialSelecionado(
  materiais: MaterialDisponivel[],
  codigo: string | null,
): string {
  return (
    materiais.find((material) => material.codigo === codigo)?.nome ?? 'Material não selecionado'
  );
}

export function espessuraInformadaFormatada(
  espessura: number | null,
  unidade: UnidadeComprimento | null,
): string {
  return `${espessura ?? '—'} ${unidade ?? 'cm'}`;
}
