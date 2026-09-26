import { Component, computed, input, signal } from '@angular/core';
import { CenaAnalise, GrupoResultadoCena, ResultadoCena } from '../modelo-cena/modelo-cena';

@Component({
  selector: 'app-caminho-cargas',
  templateUrl: './caminho-cargas.html',
  styleUrl: './caminho-cargas.scss',
})
export class CaminhoCargasComponent {
  protected readonly gruposResultados: Array<{ id: GrupoResultadoCena; rotulo: string }> = [
    { id: 'GEOMETRIA', rotulo: 'Geometria' },
    { id: 'QUANTITATIVOS', rotulo: 'Quantitativos' },
    { id: 'ACOES_SOLICITACOES', rotulo: 'Ações e solicitações' },
    { id: 'VERIFICACAO', rotulo: 'Verificação' },
  ];
  readonly cena = input.required<CenaAnalise>();
  protected readonly elementoSelecionadoId = signal('');
  protected readonly elementoSelecionado = computed(() =>
    this.cena().elementos.find((elemento) => elemento.id === (this.elementoSelecionadoId() || this.cena().elementoInicialSelecionadoId))
      ?? this.cena().elementos[0],
  );
  protected selecionar(id: string): void { this.elementoSelecionadoId.set(id); }
  protected nomeNatureza(natureza: string): string {
    return ({ GEOMETRIA: 'Geometria', QUANTITATIVO: 'Estimativa', SOLICITACAO: 'Solicitação', VERIFICACAO: 'Verificação' } as Record<string, string>)[natureza] ?? natureza;
  }
  protected resultadosOrdenados(resultados: ResultadoCena[]): ResultadoCena[] {
    return [...resultados].sort((a, b) => a.ordem - b.ordem);
  }
  protected resultadosDoGrupo(resultados: ResultadoCena[], grupo: GrupoResultadoCena): ResultadoCena[] {
    return this.resultadosOrdenados(resultados.filter((resultado) => resultado.grupo === grupo));
  }
  protected fonteParaExibicao(fonte: string): string {
    return /\b(?:ABNT|NBR|SINAPI|Melo|Rebello|Pinheiro|Giongo|Di Pietro)\b|\(\d{4}\)/i.test(fonte)
      ? fonte : 'Sem referência externa específica para este resultado geométrico.';
  }
  protected nomeEstado(estado: string): string {
    return ({ NAO_VERIFICADO: 'Não verificado quanto à capacidade resistente', ATENDIDO: 'Atendido',
      NAO_ATENDIDO: 'Não atendido', NAO_SE_APLICA: 'Não se aplica' } as Record<string, string>)[estado] ?? estado;
  }
}
