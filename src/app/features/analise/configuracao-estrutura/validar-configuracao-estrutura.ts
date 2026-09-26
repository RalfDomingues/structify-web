import { converterParaMetros } from '../../../shared/unidades/comprimento';
import type { ValoresFormularioAnalise } from '../formulario-analise/formulario-analise';

export function validarConfiguracaoLaje(valores: ValoresFormularioAnalise, madeira: boolean): string {
  const laje = valores.viga;
  if (madeira) {
    const possuiPiso = laje.larguraLaje != null || laje.espessuraLaje != null || laje.tipoUsoLaje != null;
    if (!possuiPiso) return '';
    if (laje.larguraLaje == null || laje.espessuraLaje == null)
      return 'Informe a profundidade e a espessura das tábuas do piso superior.';
    if (laje.tipoUsoLaje === 'PERSONALIZADO' && laje.sobrecargaPersonalizadaLaje == null)
      return 'Informe a sobrecarga personalizada do piso superior.';
    return '';
  }
  const possuiComprimento = laje.comprimentoLaje != null;
  const possuiLargura = laje.larguraLaje != null;
  const possuiCarga = laje.cargaLajePorArea != null;
  const possuiEspessura = laje.espessuraLaje != null;
  const possuiUso = laje.tipoUsoLaje != null;
  if (possuiComprimento && !possuiLargura) return 'A largura da laje também precisa ser informada porque o comprimento foi preenchido.';
  if (possuiLargura && !possuiComprimento) return 'O comprimento da laje também precisa ser informado porque a largura foi preenchida.';
  if (possuiCarga && (!possuiComprimento || !possuiLargura)) return 'Para usar a carga da laje no cálculo, informe também seu comprimento e sua largura.';
  if ((possuiEspessura || possuiUso) && (!possuiComprimento || !possuiLargura)) return 'Para calcular a laje, informe também o comprimento e a largura do trecho apoiado na viga.';
  if ((possuiComprimento || possuiLargura) && !possuiEspessura && !possuiCarga) return 'Informe a espessura da laje ou uma carga conhecida; caso contrário, apague as dimensões da laje.';
  const alturaParede = converterParaMetros(valores.altura ?? 0, valores.unidadeAltura ?? 'm');
  const espessuraLaje = converterParaMetros(laje.espessuraLaje ?? 0, laje.unidadeEspessuraLaje ?? 'cm');
  if (possuiEspessura && espessuraLaje > alturaParede) return 'A espessura da laje deve caber dentro da altura total da parede.';
  if (laje.tipoUsoLaje === 'PERSONALIZADO' && laje.sobrecargaPersonalizadaLaje == null) return 'Informe a sobrecarga personalizada ou selecione outro tipo de uso.';
  return '';
}

export function validarConfiguracaoViga(valores: ValoresFormularioAnalise, madeira: boolean): string {
  if (madeira) return '';
  const viga = valores.viga;
  if (viga.largura == null && viga.fck != null) return 'Complete os dados da viga: falta informar a largura. Para analisar somente a parede, deixe os campos da viga vazios.';
  if (viga.largura == null) {
    if (viga.cargaLajePorArea != null || viga.cargaAdicionalLinear != null)
      return 'Para usar cargas da laje ou cargas adicionais, informe primeiro os dados completos da viga.';
    return '';
  }
  if (viga.cargaAdicionalLinear != null && viga.naturezaCargaAdicional == null)
    return 'Informe se a outra carga distribuída é fixa ou variável.';
  if (converterParaMetros(viga.largura, viga.unidadeLargura ?? 'cm') < 0.12)
    return 'A largura inicial da viga deve ser de pelo menos 12 cm.';
  return '';
}

export function validarConfiguracaoPilar(
  valores: ValoresFormularioAnalise,
  madeira: boolean,
  vigaConfigurada: boolean,
): string {
  const pilar = valores.pilar;
  if (!pilar.incluir) return '';
  if (!madeira && !vigaConfigurada) return 'Para calcular o pilar, informe primeiro os dados completos da viga.';
  const dimensao = converterParaMetros(pilar.menorDimensao ?? 0, pilar.unidadeMenorDimensao ?? 'cm');
  if (madeira && dimensao <= 0) return 'Informe a largura inicial dos esteios de madeira.';
  if (!madeira && dimensao < 0.14) return 'A dimensão inicial dos pilares de concreto deve ser de pelo menos 14 cm.';
  const comprimento = converterParaMetros(valores.comprimento ?? 0, valores.unidadeComprimento ?? 'm');
  if (2 * dimensao > comprimento) return 'O comprimento da parede deve comportar integralmente os dois pilares extremos.';
  return '';
}
