/** Controla as revisões do formulário e invalida respostas de análise obsoletas. */
export class EstadoRevisaoFormulario {
  private revisaoFormulario = 0;
  private sequenciaAnalise = 0;

  obterRevisaoFormulario(): number {
    return this.revisaoFormulario;
  }

  obterSequenciaAnalise(): number {
    return this.sequenciaAnalise;
  }

  registrarAlteracaoFormulario(): void {
    this.revisaoFormulario++;
  }

  invalidarAnalisesEmAndamento(): void {
    this.sequenciaAnalise++;
  }

  iniciarRequisicaoAnalise(): number {
    return ++this.sequenciaAnalise;
  }

  registrarRestauracaoFormulario(): void {
    this.registrarAlteracaoFormulario();
    this.invalidarAnalisesEmAndamento();
  }
}
