import { Component, input, output } from '@angular/core';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-dialogo-importar-projeto',
  imports: [FormsModule],
  templateUrl: './dialogo-importar-projeto.html',
  styleUrl: './dialogo-importar-projeto.scss',
})
export class DialogoImportarProjetoComponent {
  readonly aberto = input(false);
  readonly importando = input(false);
  readonly mensagem = input('');
  readonly nomeProjeto = input('');

  readonly confirmar = output<string>();
  readonly cancelar = output<void>();
  readonly nomeProjetoChange = output<string>();

  protected atualizarNome(nome: string): void {
    this.nomeProjetoChange.emit(nome);
  }

  protected confirmarImportacao(): void {
    this.confirmar.emit(this.nomeProjeto().trim());
  }

  protected cancelarAoClicarFora(evento: MouseEvent): void {
    if (evento.target === evento.currentTarget && !this.importando()) this.cancelar.emit();
  }
}
