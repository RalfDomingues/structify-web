import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ResultadosAnaliseComponent } from './resultados-analise';

describe('ResultadosAnaliseComponent', () => {
  let fixture: ComponentFixture<ResultadosAnaliseComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ResultadosAnaliseComponent] }).compileComponents();
    fixture = TestBed.createComponent(ResultadosAnaliseComponent);
    fixture.detectChanges();
  });

  it('mostra o estado vazio enquanto não existe análise', () => {
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Pronto para analisar');
  });

  it('apresenta o estado de carregamento recebido pela entrada', () => {
    fixture.componentRef.setInput('enviando', true);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Calculando áreas, materiais e resultados técnicos');
  });

  it('apresenta a orientação quando a configuração não pode ser analisada', () => {
    fixture.componentRef.setInput('mensagem', 'Informe dimensões válidas.');
    fixture.componentRef.setInput('erroEntrada', true);
    fixture.detectChanges();
    const texto = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(texto).toContain('Configuração inadequada');
    expect(texto).toContain('Informe dimensões válidas.');
  });

  it('não classifica um aviso de carregamento como configuração inadequada', () => {
    fixture.componentRef.setInput('mensagem', 'Rascunho antigo recuperado.');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('.avaliacao-inadequada')).toBeNull();
  });

});
