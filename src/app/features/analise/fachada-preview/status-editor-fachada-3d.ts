import { Component, input } from '@angular/core';
import type { AberturaFachadaPreview } from './projetar-fachada';

@Component({
  selector: 'app-status-editor-fachada-3d',
  templateUrl: './status-editor-fachada-3d.html',
  styleUrl: './status-editor-fachada-3d.scss',
})
export class StatusEditorFachada3dComponent {
  readonly aberturaSelecionada = input<AberturaFachadaPreview | null>(null);
  readonly avisoEdicao = input('');
  readonly falha = input(false);
}
