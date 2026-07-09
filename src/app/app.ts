import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { RouterOutlet } from '@angular/router';

import {
  AberturaRequest,
  AnaliseGeometricaResponse,
  AnaliseGeometricaService,
  MaterialDisponivel,
  TipoAbertura,
} from './analise-geometrica.service';
import { RespostaHealth, StatusApiService } from './status-api.service';

@Component({
  selector: 'app-root',
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatProgressSpinnerModule,
    MatSelectModule,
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
    codigoMaterial: ['', [Validators.required]],
    aberturas: this.formBuilder.array([]),
  });

  protected readonly carregando = signal(false);
  protected readonly enviandoAnalise = signal(false);
  protected readonly mensagemErro = signal('Aguardando verificação.');
  protected readonly mensagemAnalise = signal('');
  protected readonly materiais = signal<MaterialDisponivel[]>([]);
  protected readonly mensagemMateriais = signal('');
  protected readonly respostaHealth = signal<RespostaHealth | null>(null);
  protected readonly resultadoAnalise = signal<AnaliseGeometricaResponse | null>(null);
  protected readonly apiDisponivel = computed(() => this.respostaHealth()?.status === 'UP');

  ngOnInit(): void {
    this.verificarApi();
    this.carregarMateriais();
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
        codigoMaterial: dimensoes.codigoMaterial ?? '',
        aberturas: this.obterAberturasRequest(),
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

  protected mensagemCampo(nomeCampo: 'comprimento' | 'altura' | 'espessura' | 'codigoMaterial'): string {
    const campo = this.formularioDimensoes.controls[nomeCampo];

    if (campo.hasError('required')) {
      return 'Campo obrigatório';
    }

    if (campo.hasError('min')) {
      return 'Informe um valor maior que zero';
    }

    return '';
  }

  protected get aberturas(): FormArray {
    return this.formularioDimensoes.controls.aberturas;
  }

  protected adicionarAbertura(tipo: TipoAbertura): void {
    this.aberturas.push(this.criarAbertura(tipo));
  }

  protected removerAbertura(indice: number): void {
    this.aberturas.removeAt(indice);
  }

  protected mensagemCampoAbertura(indice: number, nomeCampo: 'tipo' | 'largura' | 'altura' | 'quantidade'): string {
    const campo = this.aberturas.at(indice).get(nomeCampo);

    if (campo?.hasError('required')) {
      return 'Campo obrigatório';
    }

    if (campo?.hasError('min')) {
      return 'Informe um valor maior que zero';
    }

    return '';
  }

  private criarAbertura(tipo: TipoAbertura) {
    return this.formBuilder.group({
      tipo: [tipo, [Validators.required]],
      largura: [null as number | null, [Validators.required, Validators.min(0.01)]],
      altura: [null as number | null, [Validators.required, Validators.min(0.01)]],
      quantidade: [1, [Validators.required, Validators.min(1)]],
    });
  }

  private obterAberturasRequest(): AberturaRequest[] {
    return this.aberturas.controls.map((controle) => ({
      tipo: controle.get('tipo')?.value ?? 'PORTA',
      largura: controle.get('largura')?.value ?? 0,
      altura: controle.get('altura')?.value ?? 0,
      quantidade: controle.get('quantidade')?.value ?? 0,
    }));
  }

  private carregarMateriais(): void {
    this.mensagemMateriais.set('');

    this.analiseGeometricaService.listarMateriais().subscribe({
      next: (materiais) => {
        this.materiais.set(materiais);
        this.formularioDimensoes.controls.codigoMaterial.setValue(materiais[0]?.codigo ?? '');
      },
      error: () => {
        this.materiais.set([]);
        this.mensagemMateriais.set('Não foi possível carregar os materiais disponíveis.');
      },
    });
  }

  private obterMensagemErroAnalise(erro: unknown): string {
    if (this.possuiErroDeCampos(erro)) {
      return erro.error.campos.map((campo) => campo.mensagem).join(' ');
    }

    if (this.possuiMensagemErroApi(erro)) {
      return erro.error.mensagem;
    }

    return 'Não foi possível calcular a análise. Verifique se a API está disponível.';
  }

  private possuiMensagemErroApi(erro: unknown): erro is {
    error: { mensagem: string };
  } {
    return (
      typeof erro === 'object' &&
      erro !== null &&
      'error' in erro &&
      typeof erro.error === 'object' &&
      erro.error !== null &&
      'mensagem' in erro.error &&
      typeof erro.error.mensagem === 'string' &&
      erro.error.mensagem.length > 0
    );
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
      Array.isArray(erro.error.campos) &&
      erro.error.campos.length > 0
    );
  }
}
