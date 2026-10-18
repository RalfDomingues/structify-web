import { Component, input, output } from '@angular/core';
import { TipoAbertura } from '../../../core/api/analise-geometrica.models';

@Component({
  selector: 'app-controles-editor-fachada-3d',
  templateUrl: './controles-editor-fachada-3d.html',
  styleUrl: './controles-editor-fachada-3d.scss',
})
export class ControlesEditorFachada3dComponent {
  readonly ferramenta = input<TipoAbertura | null>(null);
  readonly adicionandoParede = input(false);
  readonly lajeConfigurada = input(false);
  readonly lajeVisivel = input(true);
  readonly inicioParede = input(false);
  readonly quantidadeParedes = input(0);
  readonly paredeSelecionada = input(false);
  readonly podeAlinharParede = input(false);
  readonly aberturaSelecionada = input(false);

  readonly ferramentaEscolhida = output<TipoAbertura>();
  readonly adicionarParede = output<void>();
  readonly alternarLaje = output<void>();
  readonly confirmarParede = output<void>();
  readonly descartarPrevia = output<void>();
  readonly desfazerUltimaParede = output<void>();
  readonly alinharParede = output<void>();
  readonly excluirParedeSelecionada = output<void>();
  readonly excluirParedePrincipal = output<void>();
  readonly excluirAbertura = output<void>();
}
