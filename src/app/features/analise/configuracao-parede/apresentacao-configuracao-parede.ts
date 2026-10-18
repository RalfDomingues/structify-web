import type { MaterialDisponivel } from '../../../core/api/analise-geometrica.models';
import { converterParaMetros, type UnidadeComprimento } from '../../../shared/unidades/comprimento';
import { formatarNumeroResultado } from '../../../shared/formatacao/numero-resultado';

export function calcularAvisoEspessuraMaterial(
  materiais: MaterialDisponivel[],
  codigoMaterial: string | null,
  espessura: number | null,
  unidade: UnidadeComprimento | null,
): string {
  const material = materiais.find(item => item.codigo === codigoMaterial);
  if (!material || espessura === null) return '';

  const espessuraMetros = converterParaMetros(espessura, unidade ?? 'cm');
  if (Math.abs(espessuraMetros - material.espessuraNominalMetros) < 0.000001) return '';
  if (material.sistemaConstrutivo === 'TABUA_E_MATA_JUNTA') return '';

  const referencias = material.codigo === 'BLOCO_CERAMICO' ? [9, 11.5, 14] : [9, 14, 19];
  const informadaCm = espessuraMetros * 100;
  const referenciaCm = referencias.reduce((escolhida, candidata) =>
    Math.abs(candidata - informadaCm) < Math.abs(escolhida - informadaCm) ? candidata : escolhida);
  const categoriaVaoCm = [10, 15, 20].find(categoria => categoria >= informadaCm) ?? 20;
  return `Espessura informada: ${formatarNumeroResultado(informadaCm)} cm. Blocos e argamassa usam a composição SINAPI de ${formatarNumeroResultado(referenciaCm)} cm, a mais próxima para este material. Vergas e contravergas usam a categoria de ${formatarNumeroResultado(categoriaVaoCm)} cm. A geometria e a referência axial da parede usam a espessura informada.`;
}

export function visualizacaoParedeValida(comprimento: number | null, altura: number | null): boolean {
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

export function nomeMaterialSelecionado(materiais: MaterialDisponivel[], codigo: string | null): string {
  return materiais.find(material => material.codigo === codigo)?.nome ?? 'Material não selecionado';
}

export function espessuraInformadaFormatada(
  espessura: number | null,
  unidade: UnidadeComprimento | null,
): string {
  return `${espessura ?? '—'} ${unidade ?? 'cm'}`;
}
