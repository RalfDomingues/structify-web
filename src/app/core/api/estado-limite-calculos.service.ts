import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class EstadoLimiteCalculosService {
  private requisicoesAguardando = 0;
  readonly aguardando = signal(false);

  iniciarEspera(): void {
    this.requisicoesAguardando += 1;
    this.aguardando.set(true);
  }

  finalizarEspera(): void {
    if (this.requisicoesAguardando === 0) return;
    this.requisicoesAguardando -= 1;
    this.aguardando.set(this.requisicoesAguardando > 0);
  }
}
