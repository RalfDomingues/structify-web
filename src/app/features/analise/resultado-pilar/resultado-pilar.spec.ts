import { TestBed } from '@angular/core/testing';
import type { ResultadoPilar } from '../../../core/api/analise-geometrica.models';
import { ResultadoPilarComponent } from './resultado-pilar';

describe('ResultadoPilarComponent', () => {
  it('apresenta seção em centímetros, solicitação, parcelas e memória técnica recebida', () => {
    const fixture = TestBed.createComponent(ResultadoPilarComponent);
    fixture.componentRef.setInput('pilar', criarResultadoPilar());
    fixture.detectChanges();

    const texto = fixture.nativeElement.textContent as string;
    expect(texto).toContain('19,00 × 30,00 cm');
    expect(texto).toContain('Solicitação de cálculo Nd');
    expect(texto).toContain('42,00 kN');
    expect(texto).toContain('Reação de cálculo recebida da viga');
    expect(texto).toContain('37,00 kN');
    expect(texto).toContain('Peso próprio característico do pilar');
    expect(texto).toContain('2,50 kN');
    expect(texto).toContain('Carga permanente da viga');
    expect(texto).toContain('36,00 kN');
    expect(texto).toContain('Memória independente do fixture');
    expect(texto).toContain('Fonte normativa informada');
    expect(texto).toContain('Não inclui excentricidade local');
  });
});

function criarResultadoPilar(): ResultadoPilar {
  return {
    codigoRegra: 'PILAR-001',
    alturaLivre: 2.8,
    posicao: 'EXTREMIDADE',
    menorDimensao: 0.19,
    maiorDimensao: 0.3,
    areaTeorica: 0.055,
    areaAdotada: 0.057,
    coeficienteCorrecaoPosicao: 1.1,
    coeficienteAdicionalGammaN: 1.0,
    solicitacaoVigaDeCalculo: 37,
    pesoProprioPilarCaracteristico: 2.5,
    solicitacaoTotalDeCalculo: 42,
    parcelasSolicitacao: [
      {
        codigo: 'VIGA',
        descricao: 'Carga permanente da viga',
        valorCaracteristico: 30,
        coeficientePonderacao: 1.2,
        valorDeCalculo: 36,
        unidade: 'kN',
        naturezaConsiderada: 'PERMANENTE',
      },
    ],
    estadoVerificacaoEstrutural: 'NAO_VERIFICADO',
    memoriaCalculo: 'Memória independente do fixture',
    fonte: 'Fonte normativa informada',
    limitacoes: 'Não inclui excentricidade local',
  };
}
