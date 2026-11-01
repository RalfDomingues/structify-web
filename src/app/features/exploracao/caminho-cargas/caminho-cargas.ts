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
      if (id) this.selecionar(id);
    });
  }
  protected readonly vista = signal<'2D' | '3D' | null>(null);
  protected readonly vistaEfetiva = computed(
    () => this.vista() ?? (this.cena().modeloConjunto ? '3D' : '2D'),
  );
  protected readonly paredeSelecionadaId = signal('principal');
  protected readonly paredesConjunto = computed(() => {
    const paredes = new Map<string, string>();
    for (const elemento of this.cena().elementos) {
      if (elemento.tipo !== 'PAREDE' || !elemento.paredeConjuntoId) continue;
      paredes.set(elemento.paredeConjuntoId, elemento.rotulo.split(' · ')[0]);
    }
    return [...paredes].map(([id, rotulo]) => ({ id, rotulo }));
  });
  protected readonly elementos2D = computed(() =>
    this.cena().modeloConjunto
      ? (this.cena().elementosVista2D ?? this.cena().elementos).filter(
          (elemento) =>
            elemento.paredeConjuntoId === this.paredeSelecionadaId() ||
            elemento.paredesConjuntoIds?.includes(this.paredeSelecionadaId()) ||
            (!elemento.paredeConjuntoId && elemento.paredesConjuntoIds === undefined),
        )
      : this.cena().elementos,
  );
  protected readonly elementoSelecionadoId = signal('');
  protected readonly idSelecionadoEfetivo = computed(() => this.elementoSelecionado()?.id ?? '');
  protected readonly vista3dDisponivel = computed(() =>
    this.cena().elementos.some(
      (elemento) =>
        elemento.tipo === 'PAREDE' &&
        elemento.geometriaEspacial &&
        !elemento.geometriaEspacial.esquematica,
    ),
  );
  protected readonly elementoSelecionado = computed(() => {
    const elementos = this.vistaEfetiva() === '2D' ? this.elementos2D() : this.cena().elementos;
    return (
      elementos.find(
        (elemento) =>
          elemento.id ===
          (this.elementoSelecionadoId() || this.cena().elementoInicialSelecionadoId),
      ) ?? elementos[0]
    );
  });
  protected selecionar(id: string): void {
    this.elementoSelecionadoId.set(id);
    const paredeId = this.cena().elementos.find((elemento) => elemento.id === id)?.paredeConjuntoId;
    if (paredeId) this.paredeSelecionadaId.set(paredeId);
  }
  protected selecionarParede(id: string): void {
    this.paredeSelecionadaId.set(id);
    const primeiro = this.cena().elementos.find(
      (elemento) => elemento.paredeConjuntoId === id && elemento.tipo === 'PAREDE',
    );
    if (primeiro) this.elementoSelecionadoId.set(primeiro.id);
  }
  protected selecionarVista(vista: '2D' | '3D'): void {
    if (vista !== '3D' || this.vista3dDisponivel()) this.vista.set(vista);
  }
  protected resultadosOrdenados(resultados: ResultadoCena[]): ResultadoCena[] {
    return [...resultados].sort((a, b) => a.ordem - b.ordem);
  }
  protected resultadosDoGrupo(
    resultados: ResultadoCena[],
    grupo: GrupoResultadoCena,
  ): ResultadoCena[] {
    const proprios = this.resultadosOrdenados(
      resultados.filter((resultado) => resultado.grupo === grupo),
    );
    if (grupo === 'GEOMETRIA') return proprios.slice(0, 1);
    if (grupo === 'QUANTITATIVOS')
      return [
        proprios.find((resultado) => !/^(Não calculad[oa]|Indisponível)$/.test(resultado.valor)) ??
          proprios[0],
      ].filter(Boolean);
    if (grupo !== 'ACOES_SOLICITACOES') return proprios;
    const resumo = new Set(
      ['GEOMETRIA', 'QUANTITATIVOS'].flatMap((id) =>
        this.resultadosDoGrupo(resultados, id as GrupoResultadoCena),
      ),
    );
    const complementares = (['GEOMETRIA', 'QUANTITATIVOS'] as const).flatMap((id) =>
      this.resultadosOrdenados(resultados.filter((resultado) => resultado.grupo === id)).filter(
        (resultado) => !resumo.has(resultado),
      ),
    );
    return [...proprios, ...complementares];
  }
  protected fonteParaExibicao(fonte: string): string {
    return /\b(?:ABNT|NBR|SINAPI|Melo|Rebello|Pinheiro|Giongo|Di Pietro)\b|\(\d{4}\)/i.test(fonte)
      ? fonte
      : 'Sem referência externa específica para este resultado geométrico.';
  }
  protected classeMaterial(material: string): 'madeira' | 'concreto' | 'alvenaria' {
    if (/madeira|arauc[aá]ria|t[aá]bua/i.test(material)) return 'madeira';
    if (/concreto|cimento/i.test(material)) return 'concreto';
    return 'alvenaria';
  }
}
