import { afterEach, describe, expect, it } from 'vitest';

import { obterConfiguracaoStructify } from './configuracao-api';

const escopoGlobal = globalThis as typeof globalThis & {
  structifyConfig?: { apiUrl?: string };
};

interface RuntimeNode {
  spawnSync(
    command: string,
    args: string[],
    options: { encoding: 'utf8'; env: Record<string, string | undefined> },
  ): { status: number | null; stderr: string | null };
}
interface FsNode {
  mkdtemp(prefix: string): Promise<string>;
  mkdir(path: string, options: { recursive: true }): Promise<void>;
  readFile(path: string, encoding: 'utf8'): Promise<string>;
  readFile(path: string): Promise<Uint8Array>;
  writeFile(path: string, content: string, encoding: 'utf8'): Promise<void>;
  rm(path: string, options: { recursive: true; force: true }): Promise<void>;
}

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

  it('gera configuração segura em cópia temporária para fallback, espaços e caracteres escapados', async () => {
    const importarModuloNode = (nome: string) => import(nome) as Promise<unknown>;
    const [subprocesso, arquivos, sistema, caminhos, vm] = await Promise.all([
      importarModuloNode('node:child_process'),
      importarModuloNode('node:fs/promises'),
      importarModuloNode('node:os'),
      importarModuloNode('node:path'),
      importarModuloNode('node:vm'),
    ]);
    const { spawnSync } = subprocesso as RuntimeNode;
    const { mkdtemp, mkdir, readFile, rm, writeFile } = arquivos as FsNode;
    const { tmpdir } = sistema as { tmpdir(): string };
    const { join } = caminhos as { join(...partes: string[]): string };
    const { runInNewContext } = vm as { runInNewContext(code: string, contexto: object): void };
    const processo = (
      globalThis as typeof globalThis & {
        process: { execPath: string; cwd(): string; env: Record<string, string | undefined> };
      }
    ).process;
    const raizProjeto = processo.cwd();
    const origemScript = await readFile(
      join(raizProjeto, 'scripts', 'gerar-configuracao.mjs'),
      'utf8',
    );
    const caminhoAsset = join(raizProjeto, 'public', 'config.js');
    const assetAntes = await readFile(caminhoAsset);
    const temporario = await mkdtemp(join(tmpdir(), 'structify-configuracao-'));

    async function gerar(url?: string) {
      const pastaScripts = join(temporario, 'scripts');
      const pastaPublica = join(temporario, 'public');
      await mkdir(pastaScripts, { recursive: true });
      await mkdir(pastaPublica, { recursive: true });
      const script = join(pastaScripts, 'gerar-configuracao.mjs');
      await writeFile(script, origemScript, 'utf8');
      const ambiente = { ...processo.env };
      delete ambiente['STRUCTIFY_API_URL'];
      if (url !== undefined) ambiente['STRUCTIFY_API_URL'] = url;
      const execucao = spawnSync(processo.execPath, [script], { encoding: 'utf8', env: ambiente });
      expect(execucao.status, execucao.stderr ?? '').toBe(0);
      const javascript = await readFile(join(pastaPublica, 'config.js'), 'utf8');
      const contexto: { structifyConfig?: { apiUrl?: string } } = {};
      runInNewContext(javascript, contexto);
      return contexto.structifyConfig?.apiUrl;
    }

    try {
      expect(await gerar()).toBe('http://localhost:8080');
      const urlComEspacos = await gerar('  https://api.exemplo.test/base///  ');
      expect(urlComEspacos).toBe('https://api.exemplo.test/base///');
      escopoGlobal.structifyConfig = { apiUrl: urlComEspacos };
      expect(obterConfiguracaoStructify().apiUrl).toBe('https://api.exemplo.test/base');
      const urlComEscape = 'https://api.exemplo.test/caminho/"api"\\v2/';
      const valorGerado = await gerar(` ${urlComEscape} `);
      expect(valorGerado).toBe(urlComEscape);

      escopoGlobal.structifyConfig = { apiUrl: valorGerado };
      expect(obterConfiguracaoStructify().apiUrl).toBe(
        'https://api.exemplo.test/caminho/"api"\\v2',
      );
      expect(await readFile(caminhoAsset)).toEqual(assetAntes);
    } finally {
      delete escopoGlobal.structifyConfig;
      await rm(temporario, { recursive: true, force: true });
    }
  });
});
