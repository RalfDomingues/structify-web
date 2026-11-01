import { TipoAbertura } from '../../../core/api/analise-geometrica.models';
import type { AcaoEditor3d } from './acoes-editor-fachada-3d';

type AcaoParedePrincipal3d = Extract<AcaoEditor3d, { tipo: 'PAREDE' }>;
type AcaoParedeAdicional3d = Extract<AcaoEditor3d, { tipo: 'PAREDE_ADICIONAL' }>;
type AcaoRedimensionarParedeAdicional3d = Extract<
  AcaoEditor3d,
  { tipo: 'REDIMENSIONAR_PAREDE_ADICIONAL' }
>;
type AcaoAberturaAdicional3d = Extract<
  AcaoEditor3d,
  { tipo: 'ABERTURA_ADICIONAL' | 'REDIMENSIONAR_ABERTURA_ADICIONAL' }
>;
type AcaoGestoPrincipal3d = Extract<
  AcaoEditor3d,
  { tipo: 'ABERTURA' | 'REDIMENSIONAR_PAREDE' | 'REDIMENSIONAR_ABERTURA' }
>;
type AcaoSemGesto3d = Extract<AcaoEditor3d, { tipo: 'VIGA' | 'PILAR' }>;

export type DecisaoAcaoPointerDown3d =
  | { tipo: 'SEM_ALVO' }
  | { tipo: 'INSERIR_ABERTURA_PAREDE'; acao: AcaoParedePrincipal3d; tipoAbertura: TipoAbertura }
  | {
      tipo: 'INSERIR_ABERTURA_PAREDE_ADICIONAL';
      acao: AcaoParedeAdicional3d;
      tipoAbertura: TipoAbertura;
    }
  | { tipo: 'REDIMENSIONAR_PAREDE_ADICIONAL'; acao: AcaoRedimensionarParedeAdicional3d }
  | { tipo: 'MOVER_PAREDE_ADICIONAL'; acao: AcaoParedeAdicional3d }
  | { tipo: 'GESTO_ABERTURA_ADICIONAL'; acao: AcaoAberturaAdicional3d }
  | { tipo: 'SELECIONAR_PAREDE'; acao: AcaoParedePrincipal3d | AcaoParedeAdicional3d }
  | { tipo: 'ALVO_SEM_GESTO'; acao: AcaoSemGesto3d }
  | { tipo: 'GESTO_PRINCIPAL'; acao: AcaoGestoPrincipal3d };

export function decidirAcaoPointerDown3d(
  acao: AcaoEditor3d | null,
  ferramenta: TipoAbertura | null,
): DecisaoAcaoPointerDown3d {
  if (!acao) return { tipo: 'SEM_ALVO' };
  if (ferramenta && acao.tipo === 'PAREDE')
    return { tipo: 'INSERIR_ABERTURA_PAREDE', acao, tipoAbertura: ferramenta };
  if (ferramenta && acao.tipo === 'PAREDE_ADICIONAL')
    return { tipo: 'INSERIR_ABERTURA_PAREDE_ADICIONAL', acao, tipoAbertura: ferramenta };
  if (acao.tipo === 'REDIMENSIONAR_PAREDE_ADICIONAL')
    return { tipo: 'REDIMENSIONAR_PAREDE_ADICIONAL', acao };
  if (acao.tipo === 'ABERTURA_ADICIONAL' || acao.tipo === 'REDIMENSIONAR_ABERTURA_ADICIONAL')
    return { tipo: 'GESTO_ABERTURA_ADICIONAL', acao };
  if (acao.tipo === 'PAREDE_ADICIONAL') return { tipo: 'MOVER_PAREDE_ADICIONAL', acao };
  if (acao.tipo === 'PAREDE') return { tipo: 'SELECIONAR_PAREDE', acao };
  if (acao.tipo === 'VIGA' || acao.tipo === 'PILAR') return { tipo: 'ALVO_SEM_GESTO', acao };
  return { tipo: 'GESTO_PRINCIPAL', acao };
}

type AcaoAlvoParede3d = Extract<
  AcaoEditor3d,
  { tipo: 'PAREDE' | 'PAREDE_ADICIONAL' | 'VIGA' | 'PILAR' }
>;

export function permiteIniciarParede3d(
  acao: AcaoEditor3d | null | undefined,
): acao is AcaoAlvoParede3d {
  return (
    acao?.tipo === 'PAREDE' ||
    acao?.tipo === 'PAREDE_ADICIONAL' ||
    acao?.tipo === 'VIGA' ||
    acao?.tipo === 'PILAR'
  );
}

export function decidirPointerDownAdicaoParede3d(estado: {
  gestoAtivo: boolean;
  hitNaPrevia: boolean;
  hitPermiteIniciar: boolean;
}): { tipo: 'MOVER_PREVIA' | 'INICIAR' | 'IGNORAR'; bloquearEvento: boolean } {
  return {
    tipo: estado.gestoAtivo ? (estado.hitNaPrevia ? 'MOVER_PREVIA' : 'IGNORAR') : 'INICIAR',
    bloquearEvento: estado.hitNaPrevia || estado.hitPermiteIniciar,
  };
}

export type DecisaoPointerUp3d =
  | 'BOTAO_DIREITO'
  | 'PREVIA_PAREDE'
  | 'ABERTURA_ADICIONAL'
  | 'PAREDE_ADICIONAL'
  | 'GESTO_PRINCIPAL'
  | 'CLIQUE'
  | 'SEM_ACAO';

export function decidirPointerUp3d(estado: {
  botaoDireito: boolean;
  arrastandoPreviaParede: boolean;
  gestoAberturaAdicional: boolean;
  gestoParedeAdicional: boolean;
  gestoPrincipal: boolean;
  clicou: boolean;
}): DecisaoPointerUp3d {
  if (estado.botaoDireito) return 'BOTAO_DIREITO';
  if (estado.arrastandoPreviaParede) return 'PREVIA_PAREDE';
  if (estado.gestoAberturaAdicional) return 'ABERTURA_ADICIONAL';
  if (estado.gestoParedeAdicional) return 'PAREDE_ADICIONAL';
  if (estado.gestoPrincipal) return 'GESTO_PRINCIPAL';
  return estado.clicou ? 'CLIQUE' : 'SEM_ACAO';
}

export type DecisaoPointerMove3d =
  'PREVIA_PAREDE' | 'ABERTURA_ADICIONAL' | 'PAREDE_ADICIONAL' | 'GESTO_PRINCIPAL' | 'SEM_ACAO';

export function decidirPointerMove3d(estado: {
  arrastandoPreviaParede: boolean;
  gestoAberturaAdicional: boolean;
  gestoParedeAdicional: boolean;
  gestoPrincipal: boolean;
}): DecisaoPointerMove3d {
  if (estado.arrastandoPreviaParede) return 'PREVIA_PAREDE';
  if (estado.gestoAberturaAdicional) return 'ABERTURA_ADICIONAL';
  if (estado.gestoParedeAdicional) return 'PAREDE_ADICIONAL';
  return estado.gestoPrincipal ? 'GESTO_PRINCIPAL' : 'SEM_ACAO';
}
