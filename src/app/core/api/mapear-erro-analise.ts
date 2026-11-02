export function mapearErroAnalise(erro: unknown): string {
  if (possuiErroDeCampos(erro)) return erro.error.campos.map((campo) => campo.mensagem).join(' ');
  if (possuiMensagemErroApi(erro)) return erro.error.mensagem;
  if (possuiStatusHttp(erro) && erro.status === 429)
    return 'A análise atingiu temporariamente o limite de chamadas. Aguarde e tente novamente.';
  return 'Não foi possível calcular a análise. Verifique se a API está disponível.';
}

function possuiStatusHttp(erro: unknown): erro is { status: number } {
  return (
    typeof erro === 'object' && erro !== null && 'status' in erro && typeof erro.status === 'number'
  );
}

function possuiMensagemErroApi(erro: unknown): erro is { error: { mensagem: string } } {
  return (
    typeof erro === 'object' &&
    erro !== null &&
    'error' in erro &&
    typeof erro.error === 'object' &&
    erro.error !== null &&
    'mensagem' in erro.error &&
    typeof erro.error.mensagem === 'string' &&
    erro.error.mensagem.length > 0
  );
}

function possuiErroDeCampos(erro: unknown): erro is { error: { campos: { mensagem: string }[] } } {
  return (
    typeof erro === 'object' &&
    erro !== null &&
    'error' in erro &&
    typeof erro.error === 'object' &&
    erro.error !== null &&
    'campos' in erro.error &&
    Array.isArray(erro.error.campos) &&
    erro.error.campos.length > 0
  );
}
