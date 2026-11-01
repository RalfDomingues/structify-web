import { MaterialDisponivel, TipoAbertura } from '../../../core/api/analise-geometrica.models';
import { ConsultaAberturasFormulario } from '../geometria-aberturas/consulta-aberturas-formulario';
import { mensagemConflitoAberturas } from '../geometria-aberturas/mensagem-conflito-aberturas';
import {
  calcularAvisoEspessuraMaterial,
  calcularProporcaoVisualParede,
  espessuraInformadaFormatada,
  materialEhConcreto,
  materialEhMadeira,
  nomeMaterialSelecionado,
  obterEspessuraAlvenariaAdotada,
  visualizacaoParedeValida,
} from '../configuracao-parede/apresentacao-configuracao-parede';
import {
  validarConfiguracaoLaje,
  validarConfiguracaoPilar,
  validarConfiguracaoViga,
} from '../configuracao-estrutura/validar-configuracao-estrutura';
import { FormularioAnalise } from './formulario-analise';
import {
  projetarAberturasFachada,
  projetarPilaresFachada,
  type AberturaFachadaVisual,
  type ModeloFachadaPreview,
  type PilarFachadaVisual,
} from '../fachada-preview/projetar-fachada';
import { converterParaMetros } from '../../../shared/unidades/comprimento';
import { formatarNumeroResultado } from '../../../shared/formatacao/numero-resultado';

export class ApresentacaoFormularioAnalise {
  constructor(
    private readonly formulario: FormularioAnalise,
    private readonly consultaAberturas: ConsultaAberturasFormulario,
    private readonly materiais: () => MaterialDisponivel[],
    private readonly contextoProjeto: () => {
      projetoId: string | null;
      versaoId: string | null;
      paredeAtivaId: string | number | null;
      revisaoEspacial: number;
    },
    private readonly avisoEdicao: () => string,
  ) {}

  avisoEspessuraMaterial(): string {
    const dimensoes = this.formulario.getRawValue();
    return calcularAvisoEspessuraMaterial(
      this.materiais(),
      dimensoes.codigoMaterial,
      dimensoes.espessura,
      dimensoes.unidadeEspessura,
    );
  }

  visualizacaoParedeValida(): boolean {
    const dimensoes = this.formulario.getRawValue();
    return visualizacaoParedeValida(dimensoes.comprimento, dimensoes.altura);
  }

  mensagemConflitoAberturas(): string {
    return mensagemConflitoAberturas(
      this.consultaAberturas.obterRetangulosAberturas(),
      this.consultaAberturas.contextoGeometriaAberturas(),
      this.lajeConfigurada(),
    );
  }

  proporcaoVisualParede(): string {
    const dimensoes = this.formulario.getRawValue();
    return calcularProporcaoVisualParede(
      dimensoes.comprimento,
      dimensoes.unidadeComprimento,
      dimensoes.altura,
      dimensoes.unidadeAltura,
    );
  }

  paredeDeMadeiraSelecionada(): boolean {
    return materialEhMadeira(this.formulario.controls.codigoMaterial.value);
  }

  paredeDeConcretoSelecionada(): boolean {
    return materialEhConcreto(this.formulario.controls.codigoMaterial.value);
  }

  nomeMaterialSelecionado(): string {
    return nomeMaterialSelecionado(this.materiais(), this.formulario.controls.codigoMaterial.value);
  }

  espessuraInformada(): string {
    const dimensoes = this.formulario.getRawValue();
    return espessuraInformadaFormatada(dimensoes.espessura, dimensoes.unidadeEspessura);
  }

  vigaConfigurada(): boolean {
    if (this.paredeDeMadeiraSelecionada()) return false;
    const viga = this.formulario.controls.viga.getRawValue();
    const pilarIncluido = this.formulario.controls.pilar.controls.incluir.value;
    return (
      (viga.largura != null ||
        viga.fck != null ||
        pilarIncluido ||
        viga.larguraLaje != null ||
        viga.espessuraLaje != null ||
        viga.cargaLajePorArea != null ||
        viga.cargaAdicionalLinear != null) &&
      !this.mensagemConfiguracaoViga()
    );
  }

  lajeConfigurada(): boolean {
    const laje = this.formulario.controls.viga.getRawValue();
    return (
      laje.larguraLaje != null && laje.espessuraLaje != null && !this.mensagemConfiguracaoLaje()
    );
  }

  sincronizarComprimentoLaje(): void {
    if (this.paredeDeMadeiraSelecionada()) return;
    const dimensoes = this.formulario.getRawValue();
    const viga = this.formulario.controls.viga;
    const comprimento =
      viga.controls.larguraLaje.value == null || dimensoes.comprimento == null
        ? null
        : converterParaMetros(dimensoes.comprimento, dimensoes.unidadeComprimento ?? 'm');
    if (viga.controls.comprimentoLaje.value !== comprimento)
      viga.controls.comprimentoLaje.setValue(comprimento, { emitEvent: false });
    if (viga.controls.unidadeComprimentoLaje.value !== 'm')
      viga.controls.unidadeComprimentoLaje.setValue('m', { emitEvent: false });
  }

  alturaLajePercentual(): string {
    const alturaParede = this.alturaParedeMetros();
    if (!this.lajeConfigurada() || alturaParede <= 0) return '0%';
    if (this.paredeDeMadeiraSelecionada()) return '3%';
    return `${Math.min(100, (this.espessuraLajeMetros() / alturaParede) * 100)}%`;
  }

  cargaPermanentePisoMadeira(): string {
    const piso = this.formulario.controls.viga.getRawValue();
    if (piso.espessuraLaje == null) return '—';
    const espessura = converterParaMetros(piso.espessuraLaje, piso.unidadeEspessuraLaje ?? 'cm');
    return formatarNumeroResultado(espessura * 5.3955);
  }

  mensagemConfiguracaoLaje(): string {
    return validarConfiguracaoLaje(
      this.formulario.getRawValue(),
      this.paredeDeMadeiraSelecionada(),
    );
  }

  mensagemConfiguracaoViga(): string {
    return validarConfiguracaoViga(
      this.formulario.getRawValue(),
      this.paredeDeMadeiraSelecionada(),
    );
  }

  mensagemConfiguracaoPilar(): string {
    return validarConfiguracaoPilar(
      this.formulario.getRawValue(),
      this.paredeDeMadeiraSelecionada(),
      this.vigaConfigurada(),
    );
  }

  pilarConfigurado(): boolean {
    return this.formulario.controls.pilar.getRawValue().incluir === true;
  }

  aberturasParaVisualizacao(): AberturaFachadaVisual[] {
    if (!this.visualizacaoParedeValida()) return [];
    const aberturas = this.consultaAberturas
      .obterAberturasRequest()
      .map((abertura, indiceControle) => ({
        ...abertura,
        indiceControle,
      }));
    return projetarAberturasFachada(
      aberturas,
      this.comprimentoParedeMetros(),
      this.alturaParedeMetros(),
      !this.paredeDeMadeiraSelecionada(),
    );
  }

  pilaresParaVisualizacao(): PilarFachadaVisual[] {
    return projetarPilaresFachada(
      this.consultaAberturas.faixasPilaresConfigurados(),
      this.comprimentoParedeMetros(),
    );
  }

  modeloFachadaPreview(): ModeloFachadaPreview {
    const contextoCena = this.contextoProjeto();
    const geometriaEstrutural = this.formulario.controls.viga.getRawValue();
    const aberturas = this.aberturasParaVisualizacao().map((abertura) => ({
      ...abertura,
      identificacao: this.identificacaoAbertura(abertura.indiceControle),
      posicao: this.posicaoAberturaMetros(abertura.indiceControle),
      distanciaPisoFormatada: this.distanciaPisoAberturaMetros(abertura.indiceControle),
    }));
    const paredeMadeira = this.paredeDeMadeiraSelecionada();
    const paredeConcreto = this.paredeDeConcretoSelecionada();
    const comprimentoParede = this.comprimentoParedeMetros();
    const alturaParede = this.alturaParedeMetros();
    const dimensoesForm = this.formulario.getRawValue();
    const espessuraInformadaMetros = converterParaMetros(
      dimensoesForm.espessura ?? 15,
      dimensoesForm.unidadeEspessura ?? 'cm',
    );
    const espessuraAdotada = obterEspessuraAlvenariaAdotada(
      this.materiais(),
      dimensoesForm.codigoMaterial,
      espessuraInformadaMetros,
    );

    return {
      contextoProjeto: `${contextoCena.projetoId ?? 'novo'}:${contextoCena.versaoId ?? 'rascunho'}:${contextoCena.paredeAtivaId ?? 'parede-unica'}:${contextoCena.revisaoEspacial}`,
      avisoEdicao: this.avisoEdicao(),
      visualizacaoValida: this.visualizacaoParedeValida(),
      paredeMadeira,
      paredeConcreto,
      proporcaoParede: this.proporcaoVisualParede(),
      aberturas,
      pilares: this.pilaresParaVisualizacao(),
      lajeConfigurada: this.lajeConfigurada(),
      alturaLaje: this.alturaLajePercentual(),
      vigaConfigurada: this.vigaConfigurada(),
      pilarConfigurado: this.pilarConfigurado(),
      nomeMaterial: this.nomeMaterialSelecionado(),
      espessura:
        espessuraAdotada !== null &&
        Math.abs(espessuraAdotada - espessuraInformadaMetros) >= 0.000001
          ? `${formatarNumeroResultado(espessuraAdotada * 100)} cm`
          : this.espessuraInformada(),
      comprimentoParede,
      alturaParede,
      espessuraMetros: espessuraAdotada ?? espessuraInformadaMetros,
      larguraVigaMetros:
        geometriaEstrutural.largura == null
          ? 0
          : converterParaMetros(
              geometriaEstrutural.largura,
              geometriaEstrutural.unidadeLargura ?? 'cm',
            ),
      profundidadeLajeMetros:
        geometriaEstrutural.larguraLaje == null
          ? 0
          : converterParaMetros(
              geometriaEstrutural.larguraLaje,
              geometriaEstrutural.unidadeLarguraLaje ?? 'm',
            ),
      espessuraLajeMetros:
        geometriaEstrutural.espessuraLaje == null
          ? 0
          : converterParaMetros(
              geometriaEstrutural.espessuraLaje,
              geometriaEstrutural.unidadeEspessuraLaje ?? 'cm',
            ),
    };
  }

  posicaoAberturaMetros(indice: number): string {
    const centro = this.consultaAberturas.centroAberturaMetros(indice);
    return `${Number(centro.toFixed(2)).toLocaleString('pt-BR')} m`;
  }

  identificacaoAbertura(indice: number): string {
    const tipo = this.formulario.controls.aberturas.at(indice).get('tipo')?.value as TipoAbertura;
    return `${tipo === 'PORTA' ? 'Porta' : 'Janela'} ${indice + 1}`;
  }

  distanciaPisoAberturaMetros(indice: number): string {
    const abertura = this.consultaAberturas.obterAberturasRequest()[indice];
    const base = abertura ? this.consultaAberturas.baseAberturaMetros(indice, abertura) : 0;
    return `${Number(base.toFixed(2)).toLocaleString('pt-BR')} m`;
  }

  comprimentoParedeMetros(): number {
    return this.consultaAberturas.comprimentoParedeMetros();
  }
  alturaParedeMetros(): number {
    return this.consultaAberturas.alturaParedeMetros();
  }
  alturaUtilAberturasMetros(): number {
    return this.consultaAberturas.alturaUtilAberturasMetros();
  }

  private espessuraLajeMetros(): number {
    const laje = this.formulario.controls.viga.getRawValue();
    if (laje.espessuraLaje == null) return 0;
    return converterParaMetros(laje.espessuraLaje, laje.unidadeEspessuraLaje ?? 'cm');
  }
}
