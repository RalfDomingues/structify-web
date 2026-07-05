import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterOutlet } from '@angular/router';

import { RespostaHealth, StatusApiService } from './status-api.service';

@Component({
  selector: 'app-root',
  imports: [MatButtonModule, MatProgressSpinnerModule, RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App implements OnInit {
  private readonly statusApiService = inject(StatusApiService);

  protected readonly carregando = signal(false);
  protected readonly mensagemErro = signal('Aguardando verificação.');
  protected readonly respostaHealth = signal<RespostaHealth | null>(null);
  protected readonly apiDisponivel = computed(() => this.respostaHealth()?.status === 'UP');

  ngOnInit(): void {
    this.verificarApi();
  }

  protected verificarApi(): void {
    this.carregando.set(true);
    this.mensagemErro.set('');

    this.statusApiService.verificar().subscribe({
      next: (resposta) => {
        this.respostaHealth.set(resposta);
        this.carregando.set(false);
      },
      error: () => {
        this.respostaHealth.set(null);
        this.mensagemErro.set('API indisponível no momento.');
        this.carregando.set(false);
      },
    });
  }
}
