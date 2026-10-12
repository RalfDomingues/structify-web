import { TestBed } from '@angular/core/testing';
import type { AnaliseGeometricaResponse } from '../../../core/api/analise-geometrica.models';
import type { AnaliseParedeConjunto } from '../formulario-analise/analise-conjunto';
import { ResultadosAnaliseComponent } from './resultados-analise';

describe('leitura visual do conjunto', () => {
  it('marca cada parede conforme o próprio estado e conserva as demais verdes', () => {
    const fixture = TestBed.createComponent(ResultadosAnaliseComponent);
    const resultado = (estado: string, impedimentos: string[] = []) => ({
      areaBruta: 12, areaLiquida: 10, areaAberturas: 2, volume: 1,
      memoriaCalculoAberturas: 'Aberturas verificadas.',
      estimativaMaterial: { aplicavel: true, quantidade: 10, unidade: 'un',
        nomeMaterial: 'Bloco', componentes: [] },
      avaliacaoConfiguracao: { estado, impedimentos, ressalvas: [],
        criteriosAtendidos: ['Geometria calculada'] },
    } as unknown as AnaliseGeometricaResponse);
    const analises = [
      { id: null, rotulo: 'Parede principal', resultado: resultado('CONFIGURACAO_COERENTE') },
      { id: 1, rotulo: 'Parede 1', resultado: resultado('CONFIGURACAO_COM_RESSALVAS') },
      { id: 2, rotulo: 'Parede 2', resultado: resultado('CONFIGURACAO_INADEQUADA', ['Porta fora da parede']) },
    ] as AnaliseParedeConjunto[];
    fixture.componentRef.setInput('resultado', analises[0].resultado);
    fixture.componentRef.setInput('analisesConjunto', analises);
    fixture.detectChanges();
    const secoes = (fixture.nativeElement as HTMLElement).querySelectorAll('.avaliacao-parede');
    expect(secoes[0].classList.contains('avaliacao-parede-coerente')).toBe(true);
    expect(secoes[1].classList.contains('avaliacao-parede-ressalvas')).toBe(true);
    expect(secoes[2].classList.contains('avaliacao-parede-erro')).toBe(true);
    expect(secoes[0].textContent).not.toContain('Porta fora da parede');
    expect(secoes[2].textContent).toContain('Porta fora da parede');
  });
});
