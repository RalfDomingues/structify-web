import { of } from 'rxjs';
import { vi } from 'vitest';
import type { AnaliseGeometricaRequest } from '../../../core/api/analise-geometrica.models';
import type { AnaliseGeometricaService } from '../../../core/api/analise-geometrica.service';
import type { SnapshotProjeto } from '../../../core/api/perfis-locais.service';
import type { ConfiguracaoAnalisada } from '../modelos-analise';
import { EstadoAnaliseFormulario } from './estado-analise-formulario';
import { EstadoRevisaoFormulario } from './estado-revisao-formulario';
import { FluxoAnaliseConjunto } from './fluxo-analise-conjunto';

describe('FluxoAnaliseConjunto', () => {
  it('recusa snapshot de parede simples antes de consultar dependências ou enviar a análise', () => {
    const estado = new EstadoAnaliseFormulario();
    estado.enviandoAnalise.set(true);
    const obterMateriais = vi.fn(() => []);
    const obterParedeAtivaId = vi.fn(() => null);
    const obterParedePrincipalOuAtual = vi.fn(() => {
      throw new Error('não deveria consultar a parede');
    });
    const criarSnapshotAtual = vi.fn(() => ({
      schemaVersion: 1 as const,
      valores: {},
      aberturas: [],
    }));
    const api = { analisar: vi.fn(() => of({})) } as unknown as AnaliseGeometricaService;
    const request: AnaliseGeometricaRequest = {
      comprimento: 8,
      altura: 2.8,
      espessura: 0.09,
      codigoMaterial: 'BLOCO_CERAMICO',
      aberturas: [],
      viga: null,
      pilar: null,
    };
    const configuracao: ConfiguracaoAnalisada = {
      comprimento: 8,
      altura: 2.8,
      espessura: 0.09,
      material: 'Bloco cerâmico',
      portas: 0,
      janelas: 0,
      aberturas: [],
    };
    const fluxo = new FluxoAnaliseConjunto(api, estado, {
      estadoRevisao: new EstadoRevisaoFormulario(),
      obterMateriais,
      obterParedeAtivaId,
      obterParedePrincipalOuAtual,
      criarSnapshotAtual: criarSnapshotAtual as () => SnapshotProjeto,
    });

    fluxo.analisar(configuracao, request, [], 0, 0);

    expect(estado.enviandoAnalise()).toBe(false);
    expect(estado.mensagemAnalise()).toBe(
      'Revise as dimensões e aberturas de todas as paredes antes de analisar o conjunto.',
    );
    expect(criarSnapshotAtual).toHaveBeenCalledTimes(1);
    expect(obterMateriais).not.toHaveBeenCalled();
    expect(obterParedeAtivaId).not.toHaveBeenCalled();
    expect(obterParedePrincipalOuAtual).not.toHaveBeenCalled();
    expect(api.analisar).not.toHaveBeenCalled();
  });
});
