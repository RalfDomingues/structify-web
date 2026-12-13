import type { FormularioAnalise } from '../formulario-analise/formulario-analise';
import type { AberturaRequest } from '../../../core/api/analise-geometrica.models';
import { converterParaMetros } from '../../../shared/unidades/comprimento';
import {
  criarRetanguloAbertura,
  procurarRegiaoLivre,
  type PosicaoAberturaLimitada,
  type RetanguloAbertura,
} from './geometria-aberturas';
import {
  criarContextoGeometriaAberturas,
  dimensoesReservaAbertura,
  mapearAberturasDoFormulario,
  proporPosicaoAbertura,
  validarInsercaoAbertura,
} from './operacoes-aberturas';

/** Le as medidas e deriva as regiões geométricas das aberturas do formulário. */
export class ConsultaAberturasFormulario {
  constructor(
    private readonly formulario: FormularioAnalise,
    private readonly lajeConfigurada: () => boolean,
    private readonly estruturaDeMadeiraSelecionada: () => boolean,
    private readonly faixasPilaresCompartilhados: () => Array<{
      inicio: number;
      fim: number;
    }> = () => [],
  ) {}

  comprimentoParedeMetros(): number {
    const dimensoes = this.formulario.getRawValue();
    return converterParaMetros(dimensoes.comprimento ?? 0.01, dimensoes.unidadeComprimento ?? 'm');
  }

  alturaParedeMetros(): number {
    const dimensoes = this.formulario.getRawValue();
    return converterParaMetros(dimensoes.altura ?? 0.01, dimensoes.unidadeAltura ?? 'm');
  }

  contextoGeometriaAberturas() {
    const dimensoes = this.formulario.getRawValue();
    const viga = this.formulario.controls.viga.getRawValue();
    const pilar = this.formulario.controls.pilar.getRawValue();
    const contexto = criarContextoGeometriaAberturas({
      comprimento: dimensoes.comprimento,
      unidadeComprimento: dimensoes.unidadeComprimento,
      altura: dimensoes.altura,
      unidadeAltura: dimensoes.unidadeAltura,
      lajeConfigurada: this.lajeConfigurada(),
      espessuraLaje: viga.espessuraLaje,
      unidadeEspessuraLaje: viga.unidadeEspessuraLaje,
      madeira: this.estruturaDeMadeiraSelecionada(),
      pilarConfigurado: pilar.incluir === true,
      menorDimensaoPilar: pilar.menorDimensao,
      unidadeMenorDimensaoPilar: pilar.unidadeMenorDimensao,
    });
    contexto.faixasPilares.push(...this.faixasPilaresCompartilhados());
    return contexto;
  }

  alturaUtilAberturasMetros(): number {
    return this.contextoGeometriaAberturas().alturaUtil;
  }

  faixasPilaresConfigurados() {
    return this.contextoGeometriaAberturas().faixasPilares;
  }

  obterAberturasBasicas(): AberturaRequest[] {
    return mapearAberturasDoFormulario(
      this.formulario.controls.aberturas.controls.map((controle) => ({
        tipo: controle.get('tipo')?.value,
        largura: controle.get('largura')?.value,
        unidadeLargura: controle.get('unidadeLargura')?.value,
        altura: controle.get('altura')?.value,
        unidadeAltura: controle.get('unidadeAltura')?.value,
      })),
    );
  }

  obterAberturasRequest(): AberturaRequest[] {
    return this.obterAberturasBasicas().map((abertura, indice) => ({
      ...abertura,
      centroHorizontal: this.arredondar(this.centroAberturaMetros(indice)),
      distanciaPiso: this.arredondar(this.baseAberturaMetros(indice, abertura)),
    }));
  }

  centroAberturaMetros(indice: number): number {
    return (
      this.formulario.controls.aberturas.at(indice).get('centroHorizontal')?.value ??
      this.centroVisualPadrao(indice)
    );
  }

  baseAberturaMetros(indice: number, abertura: AberturaRequest): number {
    if (abertura.tipo === 'PORTA') return 0;
    const controle = this.formulario.controls.aberturas.at(indice);
    const distancia = controle.get('distanciaPiso')?.value as number | null;
    if (distancia == null)
      return Math.max(0, (this.alturaUtilAberturasMetros() - abertura.altura) / 2);
    const unidade = controle.get('unidadeDistanciaPiso')?.value ?? 'm';
    return converterParaMetros(distancia, unidade);
  }

  obterRetangulosAberturas(): RetanguloAbertura[] {
    return this.obterAberturasRequest().map((abertura, indice) => {
      const centro = this.centroAberturaMetros(indice);
      const base = this.baseAberturaMetros(indice, abertura);
      return {
        indice,
        tipo: abertura.tipo,
        largura: abertura.largura,
        altura: abertura.altura,
        esquerda: centro - abertura.largura / 2,
        direita: centro + abertura.largura / 2,
        base,
        topo: base + abertura.altura,
      };
    });
  }

  obterRetangulosVisuaisAberturas(): RetanguloAbertura[] {
    return this.obterAberturasRequest().map((abertura, indice) => {
      const dimensoes = dimensoesReservaAbertura(
        abertura,
        this.comprimentoParedeMetros(),
        this.alturaParedeMetros(),
      );
      const aberturaVisual = { ...abertura, ...dimensoes };
      const base = abertura.tipo === 'PORTA' ? 0 : this.baseAberturaMetros(indice, aberturaVisual);
      const centro = this.centroAberturaMetros(indice);
      return criarRetanguloAbertura(indice, aberturaVisual, centro, base);
    });
  }

  preverPosicaoAbertura(
    indice: number,
    centroPretendido: number,
    basePretendida: number,
  ): PosicaoAberturaLimitada | null {
    const abertura = this.obterAberturasRequest()[indice];
    if (!abertura) return null;
    return proporPosicaoAbertura(
      indice,
      abertura,
      centroPretendido,
      basePretendida,
      this.obterRetangulosAberturas(),
      this.contextoGeometriaAberturas(),
    );
  }

  procurarRegiaoLivre(
    indice: number,
    abertura: AberturaRequest,
    outras: RetanguloAbertura[],
  ): { centro: number; base: number } | null {
    return procurarRegiaoLivre(indice, abertura, outras, this.contextoGeometriaAberturas());
  }

  podeInserirAberturaNoPonto(evento: {
    tipo: AberturaRequest['tipo'];
    centroHorizontal: number;
    centroVertical: number;
  }): boolean {
    const abertura: AberturaRequest = {
      tipo: evento.tipo,
      largura: 0.6,
      altura: 0.6,
      quantidade: 1,
      centroHorizontal: 0,
      distanciaPiso: 0,
    };
    const centro = this.arredondar(evento.centroHorizontal);
    const base =
      evento.tipo === 'PORTA' ? 0 : this.arredondar(evento.centroVertical - abertura.altura / 2);
    return validarInsercaoAbertura(
      criarRetanguloAbertura(this.formulario.controls.aberturas.length, abertura, centro, base),
      this.obterRetangulosAberturas(),
      this.contextoGeometriaAberturas(),
    );
  }

  private centroVisualPadrao(indice: number): number {
    const aberturas = this.obterAberturasBasicas();
    const comprimento = this.comprimentoParedeMetros();
    const larguraOcupada = aberturas.reduce((total, abertura) => total + abertura.largura, 0);
    const espaco = Math.max(0, comprimento - larguraOcupada) / (aberturas.length + 1);
    let cursor = espaco;
    for (let atual = 0; atual < aberturas.length; atual++) {
      if (atual === indice) return cursor + aberturas[atual].largura / 2;
      cursor += aberturas[atual].largura + espaco;
    }
    return comprimento / 2;
  }

  private arredondar(valor: number): number {
    return Number(valor.toFixed(3));
  }
}
