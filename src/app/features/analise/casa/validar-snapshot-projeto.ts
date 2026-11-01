import type { ParedeCasaProjeto, SnapshotProjeto } from '../../../core/api/perfis-locais.service';
import { converterParaMetros, type UnidadeComprimento } from '../../../shared/unidades/comprimento';

type TipoCampo =
  | 'numero'
  | 'unidade'
  | 'material'
  | 'booleano'
  | 'uso'
  | 'natureza'
  | 'abertura'
  | 'viga'
  | 'pilar';

const parede: Record<string, TipoCampo> = {
  comprimento: 'numero',
  altura: 'numero',
  espessura: 'numero',
  codigoMaterial: 'material',
  unidadeComprimento: 'unidade',
  unidadeAltura: 'unidade',
  unidadeEspessura: 'unidade',
  viga: 'viga',
  pilar: 'pilar',
};
const viga: Record<string, TipoCampo> = {
  largura: 'numero',
  unidadeLargura: 'unidade',
  fck: 'numero',
  cargaLajePorArea: 'numero',
  comprimentoLaje: 'numero',
  unidadeComprimentoLaje: 'unidade',
  larguraLaje: 'numero',
  unidadeLarguraLaje: 'unidade',
  espessuraLaje: 'numero',
  unidadeEspessuraLaje: 'unidade',
  tipoUsoLaje: 'uso',
  sobrecargaPersonalizadaLaje: 'numero',
  cargaAdicionalLinear: 'numero',
  naturezaCargaAdicional: 'natureza',
};
const pilar: Record<string, TipoCampo> = {
  alturaLivre: 'numero',
  unidadeAlturaLivre: 'unidade',
  incluir: 'booleano',
  menorDimensao: 'numero',
  unidadeMenorDimensao: 'unidade',
};
const abertura: Record<string, TipoCampo> = {
  tipo: 'abertura',
  largura: 'numero',
  unidadeLargura: 'unidade',
  altura: 'numero',
  unidadeAltura: 'unidade',
  centroHorizontal: 'numero',
  distanciaPiso: 'numero',
  unidadeDistanciaPiso: 'unidade',
};

export function validarSnapshotProjeto(valor: unknown): valor is SnapshotProjeto {
  if (!objeto(valor)) return false;
  if (valor['schemaVersion'] === 1) {
    return (
      mesmasChaves(valor, ['schemaVersion', 'valores', 'aberturas']) &&
      validarConfiguracaoParede(valor)
    );
  }
  if (valor['schemaVersion'] === 3) {
    const ids = new Set<number>();
    return (
      mesmasChaves(valor, ['schemaVersion', 'valores', 'aberturas', 'paredesAdicionais']) &&
      validarConfiguracaoParede(valor) &&
      Array.isArray(valor['paredesAdicionais']) &&
      valor['paredesAdicionais'].length > 0 &&
      valor['paredesAdicionais'].length <= 100 &&
      valor['paredesAdicionais'].every((entrada: unknown) => {
        if (!validarParedeAdicional(entrada)) return false;
        const id = (entrada as { id: number }).id;
        if (ids.has(id)) return false;
        ids.add(id);
        return true;
      })
    );
  }
  if (
    valor['schemaVersion'] !== 2 ||
    !mesmasChaves(valor, ['schemaVersion', 'paredeAtivaId', 'paredes']) ||
    !Array.isArray(valor['paredes']) ||
    valor['paredes'].length !== 4 ||
    typeof valor['paredeAtivaId'] !== 'string'
  )
    return false;
  const ids = new Set<string>();
  return (
    valor['paredes'].every((entrada: unknown) => {
      if (
        !objeto(entrada) ||
        !mesmasChaves(entrada, [
          'id',
          'origemX',
          'origemZ',
          'orientacao',
          'valores',
          'aberturas',
        ]) ||
        typeof entrada['id'] !== 'string' ||
        !entrada['id'].trim() ||
        entrada['id'].length > 64 ||
        ids.has(entrada['id']) ||
        !coordenada(entrada['origemX']) ||
        !coordenada(entrada['origemZ']) ||
        ![0, 90, 180, 270].includes(entrada['orientacao'] as number) ||
        !validarConfiguracaoParede(entrada)
      )
        return false;
      ids.add(entrada['id']);
      return true;
    }) &&
    ids.has(valor['paredeAtivaId']) &&
    validarRetangulo(valor['paredes'] as ParedeCasaProjeto[])
  );
}

function validarParedeAdicional(valor: unknown): boolean {
  if (
    !objeto(valor) ||
    !(
      mesmasChaves(valor, [
        'id',
        'eixo',
        'inicioX',
        'inicioZ',
        'fimX',
        'fimZ',
        'baseY',
        'altura',
        'espessura',
        'sentido',
      ]) ||
      (mesmasChaves(valor, [
        'id',
        'eixo',
        'inicioX',
        'inicioZ',
        'fimX',
        'fimZ',
        'baseY',
        'altura',
        'espessura',
        'sentido',
        'valores',
        'aberturas',
      ]) &&
        validarConfiguracaoParede(valor))
    ) ||
    !Number.isSafeInteger(valor['id']) ||
    (valor['id'] as number) <= 0 ||
    !['X', 'Z'].includes(valor['eixo'] as string) ||
    ![
      valor['inicioX'],
      valor['inicioZ'],
      valor['fimX'],
      valor['fimZ'],
      valor['baseY'],
      valor['altura'],
      valor['espessura'],
    ].every(coordenada) ||
    ![-1, 1].includes(valor['sentido'] as number)
  )
    return false;
  const comprimento =
    valor['eixo'] === 'X'
      ? Math.abs((valor['fimZ'] as number) - (valor['inicioZ'] as number))
      : Math.abs((valor['fimX'] as number) - (valor['inicioX'] as number));
  return (
    comprimento >= 0.5 &&
    (valor['altura'] as number) > 0 &&
    (valor['espessura'] as number) >= 0.05 &&
    (valor['eixo'] === 'X'
      ? Math.abs((valor['fimX'] as number) - (valor['inicioX'] as number)) < 1e-6
      : Math.abs((valor['fimZ'] as number) - (valor['inicioZ'] as number)) < 1e-6)
  );
}

function validarRetangulo(paredes: ParedeCasaProjeto[]): boolean {
  const lados = Object.fromEntries(paredes.map((parede) => [parede.id, parede])) as Record<
    string,
    ParedeCasaProjeto
  >;
  const frente = lados['frente'];
  const direita = lados['direita'];
  const fundos = lados['fundos'];
  const esquerda = lados['esquerda'];
  if (
    !frente ||
    !direita ||
    !fundos ||
    !esquerda ||
    frente.orientacao !== 0 ||
    direita.orientacao !== 90 ||
    fundos.orientacao !== 180 ||
    esquerda.orientacao !== 270
  )
    return false;
  const comprimento = (parede: ParedeCasaProjeto): number => {
    const valor = parede.valores['comprimento'];
    return typeof valor === 'number'
      ? converterParaMetros(valor, parede.valores['unidadeComprimento'] as UnidadeComprimento)
      : NaN;
  };
  const largura = comprimento(frente);
  const profundidade = comprimento(direita);
  const igual = (a: number, b: number) => Math.abs(a - b) <= 1e-6;
  return (
    Number.isFinite(largura) &&
    largura > 0 &&
    Number.isFinite(profundidade) &&
    profundidade > 0 &&
    igual(comprimento(fundos), largura) &&
    igual(comprimento(esquerda), profundidade) &&
    igual(frente.origemX, 0) &&
    igual(frente.origemZ, 0) &&
    igual(direita.origemX, largura) &&
    igual(direita.origemZ, 0) &&
    igual(fundos.origemX, largura) &&
    igual(fundos.origemZ, profundidade) &&
    igual(esquerda.origemX, 0) &&
    igual(esquerda.origemZ, profundidade)
  );
}

function validarConfiguracaoParede(valor: Record<string, unknown>): boolean {
  return (
    validarCampos(valor['valores'], parede) &&
    Array.isArray(valor['aberturas']) &&
    valor['aberturas'].every((entrada: unknown) => validarCampos(entrada, abertura))
  );
}

function coordenada(valor: unknown): boolean {
  return typeof valor === 'number' && Number.isFinite(valor) && Math.abs(valor) <= 1_000_000_000;
}

function validarCampos(valor: unknown, campos: Record<string, TipoCampo>): boolean {
  return (
    objeto(valor) &&
    mesmasChaves(valor, Object.keys(campos)) &&
    Object.entries(campos).every(([chave, tipo]) => validarCampo(valor[chave], tipo))
  );
}

function validarCampo(valor: unknown, tipo: TipoCampo): boolean {
  switch (tipo) {
    case 'numero':
      return (
        valor === null ||
        (typeof valor === 'number' && Number.isFinite(valor) && Math.abs(valor) <= 1_000_000_000)
      );
    case 'unidade':
      return valor === 'm' || valor === 'cm' || valor === 'mm';
    case 'material':
      return (
        valor === '' ||
        valor === 'BLOCO_CERAMICO' ||
        valor === 'BLOCO_CONCRETO' ||
        valor === 'TABUA_E_MATA_JUNTA'
      );
    case 'booleano':
      return typeof valor === 'boolean';
    case 'uso':
      return (
        valor === null ||
        [
          'RESIDENCIAL_GERAL',
          'SERVICO_LAVANDERIA',
          'VARANDA',
          'COBERTURA_MANUTENCAO',
          'PERSONALIZADO',
        ].includes(valor as string)
      );
    case 'natureza':
      return valor === null || valor === 'PERMANENTE' || valor === 'VARIAVEL';
    case 'abertura':
      return valor === 'PORTA' || valor === 'JANELA';
    case 'viga':
      return validarCampos(valor, viga);
    case 'pilar':
      return validarCampos(valor, pilar);
  }
}

function objeto(valor: unknown): valor is Record<string, unknown> {
  return valor !== null && typeof valor === 'object' && !Array.isArray(valor);
}

function mesmasChaves(valor: Record<string, unknown>, esperadas: string[]): boolean {
  const chaves = Object.keys(valor);
  return chaves.length === esperadas.length && esperadas.every((chave) => chave in valor);
}
