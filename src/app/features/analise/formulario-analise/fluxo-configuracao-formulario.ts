import { signal } from '@angular/core';
import type { FormularioAnalise } from './formulario-analise';
import type { AnaliseGeometricaService } from '../../../core/api/analise-geometrica.service';
import type { MaterialDisponivel } from '../../../core/api/analise-geometrica.models';

/** Possui carregamento dos materiais e estado/ações das seções estruturais do formulário. */
export class FluxoConfiguracaoFormulario {
  readonly materiais = signal<MaterialDisponivel[]>([]);
  readonly mensagemMateriais = signal('');
  readonly secaoVigaAberta = signal(false);
  readonly secaoLajeAberta = signal(false);
  readonly secaoPilarAberta = signal(false);

  constructor(
    private readonly formulario: FormularioAnalise,
    private readonly api: AnaliseGeometricaService,
    private readonly definirMensagemAnalise: (mensagem: string) => void,
  ) {}

  carregarMateriais(projetoAtivo: () => boolean): void {
    this.mensagemMateriais.set('');
    this.api.listarMateriais().subscribe({
      next: (materiais) => {
        this.materiais.set(materiais);
        const codigoMaterial = this.formulario.controls.codigoMaterial;
        if (!projetoAtivo() && !codigoMaterial.value)
          codigoMaterial.setValue(materiais[0]?.codigo ?? '', { emitEvent: false });
      },
      error: () => {
        this.materiais.set([]);
        this.mensagemMateriais.set('Não foi possível carregar os materiais disponíveis.');
      },
    });
  }

  removerDadosViga(): void {
    this.formulario.controls.viga.patchValue({
      largura: null,
      unidadeLargura: 'cm',
      fck: null,
      cargaAdicionalLinear: null,
      naturezaCargaAdicional: null,
    });
    this.secaoVigaAberta.set(false);
    this.definirMensagemAnalise(
      'Dados da viga removidos. A parede pode ser analisada sem esse elemento.',
    );
  }

  removerDadosLaje(): void {
    this.formulario.controls.viga.patchValue({
      comprimentoLaje: null,
      unidadeComprimentoLaje: 'm',
      larguraLaje: null,
      unidadeLarguraLaje: 'm',
      cargaLajePorArea: null,
      espessuraLaje: null,
      unidadeEspessuraLaje: 'cm',
      tipoUsoLaje: null,
      sobrecargaPersonalizadaLaje: null,
    });
    this.secaoLajeAberta.set(false);
    this.definirMensagemAnalise('Dados da laje removidos.');
  }

  removerDadosPilar(): void {
    this.formulario.controls.pilar.reset({
      alturaLivre: null,
      unidadeAlturaLivre: 'm',
      incluir: false,
      menorDimensao: null,
      unidadeMenorDimensao: 'cm',
    });
    this.secaoPilarAberta.set(false);
    this.definirMensagemAnalise(
      'Dados do pilar removidos. A análise pode continuar sem esse elemento.',
    );
  }

  alternarSecaoViga(evento: Event): void {
    this.secaoVigaAberta.set((evento.target as HTMLDetailsElement).open);
  }

  alternarSecaoLaje(evento: Event): void {
    this.secaoLajeAberta.set((evento.target as HTMLDetailsElement).open);
  }

  alternarSecaoPilar(evento: Event): void {
    this.secaoPilarAberta.set((evento.target as HTMLDetailsElement).open);
  }

  abrirSecoes(): void {
    this.secaoVigaAberta.set(true);
    this.secaoLajeAberta.set(true);
    this.secaoPilarAberta.set(true);
  }

  fecharSecoes(): void {
    this.secaoVigaAberta.set(false);
    this.secaoLajeAberta.set(false);
    this.secaoPilarAberta.set(false);
  }

  restaurarSecoes(secoes: { viga: boolean; laje: boolean; pilar: boolean }): void {
    this.secaoVigaAberta.set(secoes.viga);
    this.secaoLajeAberta.set(secoes.laje);
    this.secaoPilarAberta.set(secoes.pilar);
  }
}
