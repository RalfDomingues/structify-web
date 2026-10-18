/** Superfície do formulário usada pela persistência para ler e limpar aberturas. */
export interface OperacoesFormularioProjeto {
  getRawValue(): unknown;
  controls: {
    aberturas: {
      clear(options?: { emitEvent?: boolean }): void;
      getRawValue(): unknown;
    };
  };
}
