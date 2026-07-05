import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterOutlet } from '@angular/router';

import {
  AnaliseGeometricaResponse,
  AnaliseGeometricaService,
} from './analise-geometrica.service';
import { RespostaHealth, StatusApiService } from './status-api.service';

@Component({
  selector: 'app-root',
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
    ReactiveFormsModule,
    RouterOutlet,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App implements OnInit {
  private readonly analiseGeometricaService = inject(AnaliseGeometricaService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly statusApiService = inject(StatusApiService);

  protected readonly formularioDimensoes = this.formBuilder.group({
    comprimento: [null as number | null, [Validators.required, Validators.min(0.01)]],
    altura: [null as number | null, [Validators.required, Validators.min(0.01)]],
    espessura: [null as number | null, [Validators.required, Validators.min(0.01)]],
  });

  protected readonly carregando = signal(false);
  protected readonly enviandoAnalise = signal(false);
  protected readonly mensagemErro = signal('Aguardando verificação.');
  protected readonly mensagemAnalise = signal('');
  protected readonly respostaHealth = signal<RespostaHealth | null>(null);
  protected readonly resultadoAnalise = signal<AnaliseGeometricaResponse | null>(null);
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

  protected analisarParede(): void {
    if (this.formularioDimensoes.invalid) {
      this.formularioDimensoes.markAllAsTouched();
      return;
    }

    const dimensoes = this.formularioDimensoes.getRawValue();

    this.enviandoAnalise.set(true);
    this.mensagemAnalise.set('');
    this.resultadoAnalise.set(null);

    this.analiseGeometricaService
      .analisar({
        comprimento: dimensoes.comprimento ?? 0,
        altura: dimensoes.altura ?? 0,
        espessura: dimensoes.espessura ?? 0,
      })
      .subscribe({
        next: (resultado) => {
          this.resultadoAnalise.set(resultado);
          this.enviandoAnalise.set(false);
        },
        error: (erro) => {
          this.mensagemAnalise.set(this.obterMensagemErroAnalise(erro));
          this.enviandoAnalise.set(false);
        },
      });
  }

  protected mensagemCampo(nomeCampo: 'comprimento' | 'altura' | 'espessura'): string {
    const campo = this.formularioDimensoes.controls[nomeCampo];

    if (campo.hasError('required')) {
      return 'Campo obrigatório';
    }

    if (campo.hasError('min')) {
      return 'Informe um valor maior que zero';
    }

    return '';
  }

  private obterMensagemErroAnalise(erro: unknown): string {
    if (this.possuiErroDeCampos(erro)) {
      return erro.error.campos.map((campo) => campo.mensagem).join(' ');
    }

    return 'Não foi possível calcular a análise. Verifique se a API está disponível.';
  }

  private possuiErroDeCampos(erro: unknown): erro is {
    error: { campos: { mensagem: string }[] };
  } {
    return (
      typeof erro === 'object' &&
      erro !== null &&
      'error' in erro &&
      typeof erro.error === 'object' &&
      erro.error !== null &&
      'campos' in erro.error &&
      Array.isArray(erro.error.campos)
    );
  }
}
