import { afterEach, describe, expect, it } from 'vitest';

import { obterConfiguracaoStructify } from './configuracao-api';

const escopoGlobal = globalThis as typeof globalThis & {
  structifyConfig?: { apiUrl?: string };
};

describe('obterConfiguracaoStructify', () => {
  afterEach(() => {
    delete escopoGlobal.structifyConfig;
  });

  it('deve usar a URL local quando não houver configuração externa', () => {
    expect(obterConfiguracaoStructify().apiUrl).toBe('http://localhost:8080');
  });

  it('deve usar a URL configurada e remover a barra final', () => {
    escopoGlobal.structifyConfig = { apiUrl: 'https://api.structify.example/' };

    expect(obterConfiguracaoStructify().apiUrl).toBe('https://api.structify.example');
  });
});
