import { Component, input } from '@angular/core';

@Component({
  selector: 'app-avisos-posicionamento-fachada-3d',
  templateUrl: './avisos-posicionamento-fachada-3d.html',
  styleUrl: './avisos-posicionamento-fachada-3d.scss',
})
export class AvisosPosicionamentoFachada3dComponent {
  readonly adicionandoParede = input(false);
  readonly avisoPosicionamento = input('');
  readonly encaixeAtivo = input('');
  readonly nivelLajeAtivo = input(false);
  readonly profundidadeLajeAtiva = input(false);
  readonly alturaReferenciaAtiva = input('');
}
