import * as THREE from 'three';
import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import type { ModeloFachadaPreview } from './projetar-fachada';
import { aplicarMovimentoGestoPrincipalEditor3d } from './movimento-gesto-principal-editor-3d';
import {
  iniciarGestoPrincipal3d,
  resolverSolturaPrincipal,
  type AlteracaoPendente3d,
  type GestoPrincipal3d,
} from './gestos-editor-3d';
import type { AcaoEditor3d } from './acoes-editor-fachada-3d';

/** Possui o estado transitório e as transições do gesto sobre a parede principal. */
export class FluxoGestoPrincipalEditor3d {
  private gesto: (GestoPrincipal3d & { grupo: THREE.Group }) | null = null;

  get ativo(): boolean {
    return this.gesto !== null;
  }
  get alteracao(): AlteracaoPendente3d | null {
    return this.gesto?.alteracao ?? null;
  }

  iniciar(
    acao: AcaoEditor3d,
    ponto: { x: number; y: number },
    abertura:
      | { centroHorizontal: number; distanciaPiso: number; largura: number; altura: number }
      | null
      | undefined,
    dimensoesParede: { comprimento: number; altura: number },
    grupo: THREE.Group,
  ): void {
    this.gesto = { ...iniciarGestoPrincipal3d(acao, ponto, abertura, dimensoesParede), grupo };
  }

  mover(
    ponto: THREE.Vector3,
    modelo: ModeloFachadaPreview,
    paredes: ParedeAdicionalProjeto[],
    preverPosicao: (
      indice: number,
      centro: number,
      base: number,
    ) => { centro: number; base: number } | null,
  ) {
    if (!this.gesto) return null;
    return aplicarMovimentoGestoPrincipalEditor3d(
      this.gesto,
      ponto,
      modelo,
      paredes,
      preverPosicao,
    );
  }

  finalizar(paredes: ParedeAdicionalProjeto[]): AlteracaoPendente3d | null {
    if (!this.gesto) return null;
    const alteracao = resolverSolturaPrincipal(this.gesto.alteracao, paredes);
    this.gesto = null;
    return alteracao;
  }

  cancelar(): boolean {
    if (!this.gesto) return false;
    this.gesto = null;
    return true;
  }

  limpar(): void {
    this.gesto = null;
  }
}
