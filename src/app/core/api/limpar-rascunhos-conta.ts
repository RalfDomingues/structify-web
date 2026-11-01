/** Remove apenas rascunhos legados associados à conta encerrada ou substituída. */
export function limparRascunhosConta(contaId: string): void {
  const armazenamento = globalThis.localStorage;
  if (!armazenamento) return;
  const prefixo = `structify.rascunho.${encodeURIComponent(contaId)}.`;
  try {
    for (let indice = armazenamento.length - 1; indice >= 0; indice--) {
      const chave = armazenamento.key(indice);
      if (chave?.startsWith(prefixo)) armazenamento.removeItem(chave);
    }
  } catch {
    /* A limpeza não pode impedir a saída da conta. */
  }
}
