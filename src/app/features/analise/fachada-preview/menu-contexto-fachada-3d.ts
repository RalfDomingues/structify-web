import { Component, input, output } from '@angular/core';
import { TipoAbertura } from '../../../core/api/analise-geometrica.models';
import type { MenuContexto3d } from './menu-contexto-editor-3d';

@Component({
  selector: 'app-menu-contexto-fachada-3d',
  templateUrl: './menu-contexto-fachada-3d.html',
  styleUrl: './menu-contexto-fachada-3d.scss',
})
export class MenuContextoFachada3dComponent {
  readonly menu = input.required<MenuContexto3d>();
  readonly adicionarParede = output<void>();
  readonly inserirAbertura = output<TipoAbertura>();
  readonly excluirAlvo = output<void>();

  protected idParedeAdicional(): number | null {
    const menu = this.menu();
    return menu.alvo === 'PAREDE_ADICIONAL' ? menu.id : null;
  }
}
