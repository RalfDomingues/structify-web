import * as THREE from 'three';
import type { ModeloFachadaPreview } from './projetar-fachada';
import type { AcaoEditor3d } from './acoes-editor-fachada-3d';
import { arrastouComBotaoDireito } from './gestos-editor-3d';
import { resolverMenuContexto3d, type MenuContexto3d } from './menu-contexto-editor-3d';

export interface ContextoFluxoMenuContextoEditor3d {
  renderer(): THREE.WebGLRenderer | undefined;
  modelo(): ModeloFachadaPreview;
  intersecar(evento: MouseEvent): AcaoEditor3d | null;
  intersecarHit(evento: MouseEvent): THREE.Intersection | null;
  intersectarPlano(evento: MouseEvent): THREE.Vector3 | null;
  definirMenu(menu: MenuContexto3d | null): void;
}

/** Mantém o ciclo do clique direito separado da coordenação de gestos do editor. */
export class FluxoMenuContextoEditor3d {
  private inicioBotaoDireito: { x: number; y: number } | null = null;
  private arrastou = false;

  constructor(private readonly contexto: ContextoFluxoMenuContextoEditor3d) {}

  iniciar(evento: PointerEvent): void {
    this.inicioBotaoDireito = { x: evento.clientX, y: evento.clientY };
    this.arrastou = false;
  }

  mover(evento: PointerEvent): void {
    if (arrastouComBotaoDireito(this.inicioBotaoDireito, { x: evento.clientX, y: evento.clientY }))
      this.arrastou = true;
  }

  abrir(evento: MouseEvent): void {
    const contexto = this.contexto;
    evento.preventDefault();
    if (
      this.arrastou ||
      arrastouComBotaoDireito(this.inicioBotaoDireito, { x: evento.clientX, y: evento.clientY })
    ) {
      this.limpar();
      return;
    }
    this.inicioBotaoDireito = null;
    const renderer = contexto.renderer();
    if (!renderer) return;
    const acao = contexto.intersecar(evento);
    const retangulo = renderer.domElement.getBoundingClientRect();
    let pontoParede: { x: number; y: number } | null = null;
    if (acao?.tipo === 'PAREDE_ADICIONAL') {
      const hit = contexto.intersecarHit(evento);
      if (hit) pontoParede = hit.object.worldToLocal(hit.point.clone());
    } else if (acao?.tipo === 'PAREDE') {
      pontoParede = contexto.intersectarPlano(evento);
    }
    const modelo = contexto.modelo();
    const menu = resolverMenuContexto3d({
      acao,
      cursor: { x: evento.clientX, y: evento.clientY },
      retangulo,
      pontoParede,
      dimensoesParedePrincipal: {
        comprimento: modelo.comprimentoParede,
        altura: modelo.alturaParede,
      },
    });
    if (menu !== undefined) contexto.definirMenu(menu);
  }

  cancelar(): void {
    this.limpar();
  }

  private limpar(): void {
    this.inicioBotaoDireito = null;
    this.arrastou = false;
  }
}
