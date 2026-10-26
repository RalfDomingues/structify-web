import { Component, HostListener, input, output } from '@angular/core';

export interface DadosConfirmacaoPagina {
  titulo: string;
  mensagem: string;
  confirmar: string;
  perigosa?: boolean;
}

@Component({
  selector: 'app-dialogo-confirmacao-pagina',
  templateUrl: './dialogo-confirmacao-pagina.html',
  styleUrl: './dialogo-confirmacao-pagina.scss',
})
export class DialogoConfirmacaoPaginaComponent {
  readonly confirmacao = input<DadosConfirmacaoPagina | null>(null);
  readonly confirmar = output<void>();
  readonly cancelar = output<void>();

  @HostListener('window:keydown.escape')
  protected cancelarComEscape(): void {
    if (this.confirmacao()) this.cancelar.emit();
  }

  protected cancelarAoClicarNoFundo(evento: MouseEvent): void {
    if (evento.target === evento.currentTarget) this.cancelar.emit();
  }
}
