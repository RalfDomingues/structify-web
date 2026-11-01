import type { DestroyRef } from '@angular/core';
import type { FormularioAnalise } from './formulario-analise';
import type { EditorAberturas } from '../geometria-aberturas/editor-aberturas';
import type { ApresentacaoFormularioAnalise } from './apresentacao-formulario-analise';
import type { EstadoAnaliseFormulario } from './estado-analise-formulario';
import type { EstadoRevisaoFormulario } from './estado-revisao-formulario';
import { observarAlteracoesFormulario } from './observar-alteracoes-formulario';

interface DependenciasObservacaoFormulario {
  sincronizarParedeAtiva(): void;
  estadoRevisao: EstadoRevisaoFormulario;
  marcarAlteracoesNaoSalvas(): void;
}

/** Liga as alterações dos controles às atualizações derivadas e à invalidação da análise. */
export class FluxoObservacaoFormularioAnalise {
  constructor(
    private readonly formulario: FormularioAnalise,
    private readonly destroyRef: DestroyRef,
    private readonly editorAberturas: EditorAberturas,
    private readonly apresentacao: ApresentacaoFormularioAnalise,
    private readonly analise: EstadoAnaliseFormulario,
    private readonly dependencias: DependenciasObservacaoFormulario,
  ) {}

  conectar(): void {
    observarAlteracoesFormulario(this.formulario, this.destroyRef, {
      aoAlterarFormulario: () => this.aoAlterarFormulario(),
      aoAlterarDimensao: (campo) => {
        if (campo === 'comprimento' || campo === 'unidadeComprimento')
          this.apresentacao.sincronizarComprimentoLaje();
        this.revalidarPosicoesAberturas();
      },
      aoAlterarMaterial: () => this.aoAlterarMaterial(),
      aoAlterarPilar: () => this.revalidarPosicoesAberturas(),
      aoAlterarLaje: (campo) => {
        if (campo === 'larguraLaje') this.apresentacao.sincronizarComprimentoLaje();
        this.revalidarPosicoesAberturas();
      },
    });
    this.apresentacao.sincronizarComprimentoLaje();
  }

  private aoAlterarFormulario(): void {
    this.dependencias.sincronizarParedeAtiva();
    this.dependencias.estadoRevisao.registrarAlteracaoFormulario();
    this.dependencias.estadoRevisao.invalidarAnalisesEmAndamento();
    this.analise.erroAnalise.set(false);
    this.dependencias.marcarAlteracoesNaoSalvas();
    this.analise.enviandoAnalise.set(false);
    if (!this.analise.resultadoAnalise()) return;
    this.analise.resultadoAnalise.set(null);
    this.analise.configuracaoAnalisada.set(null);
    this.analise.analisesConjunto.set([]);
    this.analise.mensagemAnalise.set(
      'A configuração foi alterada. Analise novamente para atualizar os resultados.',
    );
  }

  private aoAlterarMaterial(): void {
    if (this.apresentacao.paredeDeMadeiraSelecionada()) {
      this.formulario.controls.viga.reset(
        {
          unidadeLargura: 'cm',
          unidadeComprimentoLaje: 'm',
          unidadeLarguraLaje: 'm',
          unidadeEspessuraLaje: 'cm',
        },
        { emitEvent: false },
      );
      this.formulario.controls.pilar.patchValue({ incluir: false }, { emitEvent: false });
    }
    this.apresentacao.sincronizarComprimentoLaje();
    this.revalidarPosicoesAberturas();
  }

  private revalidarPosicoesAberturas(): void {
    this.editorAberturas.aberturas.controls.forEach((_, indice) =>
      this.editorAberturas.revalidarPosicaoAbertura(indice),
    );
  }
}
