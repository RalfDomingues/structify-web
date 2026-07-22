export interface ConfiguracaoStructify {
  apiUrl: string;
}

const CONFIGURACAO_PADRAO: ConfiguracaoStructify = {
  apiUrl: 'http://localhost:8080',
};

export function obterConfiguracaoStructify(): ConfiguracaoStructify {
  const escopoGlobal = globalThis as typeof globalThis & {
    structifyConfig?: Partial<ConfiguracaoStructify>;
  };
  const apiUrl = escopoGlobal.structifyConfig?.apiUrl?.trim();

  return {
    apiUrl: removerBarraFinal(apiUrl || CONFIGURACAO_PADRAO.apiUrl),
  };
}

function removerBarraFinal(valor: string): string {
  return valor.replace(/\/+$/, '');
}
