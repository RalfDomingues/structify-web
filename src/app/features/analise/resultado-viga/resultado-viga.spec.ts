import { TestBed } from '@angular/core/testing';

import { ResultadoViga } from '../../../core/api/analise-geometrica.models';
import { ResultadoVigaComponent } from './resultado-viga';

describe('ResultadoVigaComponent', () => {
  it('deve descrever somente as parcelas realmente usadas na carga total', () => {
    const fixture = TestBed.createComponent(ResultadoVigaComponent);
    fixture.componentRef.setInput('viga', criarResultadoViga());
    fixture.detectChanges();

    const texto = fixture.nativeElement.textContent;
    expect(texto).toContain(
      'Peso próprio da viga, Peso próprio da vedação e Carga distribuída da laje',
    );
    expect(texto).not.toContain('Carga adicional informada');
  });

  it('apresenta as grandezas nos campos e unidades definidos pelo resultado da API', () => {
    const fixture = TestBed.createComponent(ResultadoVigaComponent);
    fixture.componentRef.setInput('viga', {
      ...criarResultadoViga(),
      avisoCargaLaje: 'Carga de laje ausente nesta análise.',
    });
    fixture.detectChanges();

    const elemento = fixture.nativeElement as HTMLElement;
    const texto = elemento.textContent ?? '';
    expect(texto).toContain('0,12 × 0,40 m');
    expect(texto).toContain('Carga característica total sobre a viga13,30 kN/m');
    expect(texto).toContain('Momento máximo Mₖ26,60 kN·m');
    expect(texto).toContain('Reação em cada apoio desta viga26,60 kN');
    expect(elemento.querySelector('[role="alert"]')?.textContent).toContain(
      'Carga de laje ausente nesta análise.',
    );
    expect(texto).toContain('Estimativa preliminar.');
  });
});

function criarResultadoViga(): ResultadoViga {
  return {
    codigoRegraGeometrica: 'VIGA-GEO-001',
    codigoRegraCarga: 'VIGA-CARGA-001',
    vao: 4,
    largura: 0.12,
    alturaEstimadaSemArredondamento: 0.4,
    alturaAdotada: 0.4,
    fck: 25,
    parcelasCarga: [
      {
        codigo: 'PESO_PROPRIO_VIGA',
        descricao: 'Peso próprio da viga',
        valor: 1.2,
        unidade: 'kN/m',
        memoriaCalculo: 'q_pp = b × h × 25',
      },
      {
        codigo: 'PAREDE',
        descricao: 'Peso próprio da vedação',
        valor: 2.1,
        unidade: 'kN/m',
        memoriaCalculo: 'q_PAR',
      },
      {
        codigo: 'LAJE',
        descricao: 'Carga distribuída da laje',
        valor: 10,
        unidade: 'kN/m',
        memoriaCalculo: 'q_RL',
      },
    ],
    cargaCaracteristicaTotal: 13.3,
    momentoFletorCaracteristicoMaximo: 26.6,
    cortanteCaracteristicoMaximo: 26.6,
    reacaoApoioA: 26.6,
    reacaoApoioB: 26.6,
    avisoCargaLaje: null,
    estadoVerificacaoEstrutural: 'NAO_VERIFICADO',
    memoriaCalculo: 'q_total = soma das parcelas',
    fonte: 'Fontes técnicas',
    limitacoes: 'Estimativa preliminar.',
  };
}
