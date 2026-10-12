import { Component, computed, effect, input, signal } from '@angular/core';
import type { ConfiguracaoCena } from '../modelo-cena/configuracao-cena';
import { CenaAnalise, GrupoResultadoCena, ResultadoCena } from '../modelo-cena/modelo-cena';
import { VistaCargas3dComponent } from './vista-cargas-3d';

@Component({
  selector: 'app-caminho-cargas',
  imports: [VistaCargas3dComponent],
  templateUrl: './caminho-cargas.html',
  styleUrl: './caminho-cargas.scss',
})
export class CaminhoCargasComponent {
  protected readonly gruposResultados: Array<{ id: GrupoResultadoCena; rotulo: string }> = [
    { id: 'VERIFICACAO', rotulo: 'Comparação com limite' },
    { id: 'GEOMETRIA', rotulo: 'Geometria' },
    { id: 'QUANTITATIVOS', rotulo: 'Quantitativos' },
    { id: 'ACOES_SOLICITACOES', rotulo: 'Cargas e efeitos na peça' },
  ];
  readonly cena = input.required<CenaAnalise>();
  readonly configuracao = input.required<ConfiguracaoCena>();
  readonly focoElementoId = input('');
  constructor() {
    effect(() => {
      const id = this.focoElementoId();
      if (id) this.elementoSelecionadoId.set(id);
    });
  }
  protected readonly vista = signal<'2D' | '3D'>('2D');
  protected readonly vistaEfetiva = computed(() => this.cena().modeloConjunto ? '3D' : this.vista());
  protected readonly elementoSelecionadoId = signal('');
  protected readonly idSelecionadoEfetivo = computed(() => this.elementoSelecionado()?.id ?? '');
  protected readonly vista3dDisponivel = computed(() => this.cena().elementos.some((elemento) =>
    elemento.tipo === 'PAREDE' && elemento.geometriaEspacial && !elemento.geometriaEspacial.esquematica));
  protected readonly elementoSelecionado = computed(() =>
    this.cena().elementos.find((elemento) => elemento.id === (this.elementoSelecionadoId() || this.cena().elementoInicialSelecionadoId))
      ?? this.cena().elementos[0],
  );
  protected selecionar(id: string): void { this.elementoSelecionadoId.set(id); }
  protected selecionarVista(vista: '2D' | '3D'): void {
    if (this.cena().modeloConjunto) return;
    if (vista !== '3D' || this.vista3dDisponivel()) this.vista.set(vista);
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
}
