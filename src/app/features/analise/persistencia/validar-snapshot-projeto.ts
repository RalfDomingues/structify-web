import type { SnapshotProjeto } from '../../../core/api/perfis-locais.service';

type TipoCampo = 'numero' | 'unidade' | 'material' | 'booleano' | 'uso' | 'natureza' | 'abertura' | 'viga' | 'pilar';

const parede: Record<string, TipoCampo> = {
  comprimento: 'numero', altura: 'numero', espessura: 'numero', codigoMaterial: 'material',
  unidadeComprimento: 'unidade', unidadeAltura: 'unidade', unidadeEspessura: 'unidade',
  viga: 'viga', pilar: 'pilar',
};
const viga: Record<string, TipoCampo> = {
  largura: 'numero', unidadeLargura: 'unidade', fck: 'numero', cargaLajePorArea: 'numero',
  comprimentoLaje: 'numero', unidadeComprimentoLaje: 'unidade', larguraLaje: 'numero',
  unidadeLarguraLaje: 'unidade', espessuraLaje: 'numero', unidadeEspessuraLaje: 'unidade',
  tipoUsoLaje: 'uso', sobrecargaPersonalizadaLaje: 'numero', cargaAdicionalLinear: 'numero',
  naturezaCargaAdicional: 'natureza',
};
const pilar: Record<string, TipoCampo> = {
  alturaLivre: 'numero', unidadeAlturaLivre: 'unidade', incluir: 'booleano',
  menorDimensao: 'numero', unidadeMenorDimensao: 'unidade',
};
const abertura: Record<string, TipoCampo> = {
  tipo: 'abertura', largura: 'numero', unidadeLargura: 'unidade', altura: 'numero',
  unidadeAltura: 'unidade', centroHorizontal: 'numero', distanciaPiso: 'numero',
  unidadeDistanciaPiso: 'unidade',
};

export function validarSnapshotProjeto(valor: unknown): valor is SnapshotProjeto {
  if (!objeto(valor) || !mesmasChaves(valor, ['schemaVersion', 'valores', 'aberturas'])
    || valor['schemaVersion'] !== 1 || !Array.isArray(valor['aberturas'])) return false;
  return validarCampos(valor['valores'], parede)
    && valor['aberturas'].every((entrada: unknown) => validarCampos(entrada, abertura));
}

function validarCampos(valor: unknown, campos: Record<string, TipoCampo>): boolean {
  return objeto(valor) && mesmasChaves(valor, Object.keys(campos))
    && Object.entries(campos).every(([chave, tipo]) => validarCampo(valor[chave], tipo));
}

function validarCampo(valor: unknown, tipo: TipoCampo): boolean {
  switch (tipo) {
    case 'numero': return valor === null || typeof valor === 'number'
      && Number.isFinite(valor) && Math.abs(valor) <= 1_000_000_000;
    case 'unidade': return valor === 'm' || valor === 'cm' || valor === 'mm';
    case 'material': return valor === '' || valor === 'BLOCO_CERAMICO'
      || valor === 'BLOCO_CONCRETO' || valor === 'TABUA_E_MATA_JUNTA';
    case 'booleano': return typeof valor === 'boolean';
    case 'uso': return valor === null || ['RESIDENCIAL_GERAL', 'SERVICO_LAVANDERIA', 'VARANDA',
      'COBERTURA_MANUTENCAO', 'PERSONALIZADO'].includes(valor as string);
    case 'natureza': return valor === null || valor === 'PERMANENTE' || valor === 'VARIAVEL';
    case 'abertura': return valor === 'PORTA' || valor === 'JANELA';
    case 'viga': return validarCampos(valor, viga);
    case 'pilar': return validarCampos(valor, pilar);
  }
}

function objeto(valor: unknown): valor is Record<string, unknown> {
  return valor !== null && typeof valor === 'object' && !Array.isArray(valor);
}

function mesmasChaves(valor: Record<string, unknown>, esperadas: string[]): boolean {
  const chaves = Object.keys(valor);
  return chaves.length === esperadas.length && esperadas.every(chave => chave in valor);
}
