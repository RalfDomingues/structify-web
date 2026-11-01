import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EstimativaMateriaisComponent } from './estimativa-materiais';

describe('EstimativaMateriaisComponent', () => {
  let fixture: ComponentFixture<EstimativaMateriaisComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EstimativaMateriaisComponent],
    }).compileComponents();
    fixture = TestBed.createComponent(EstimativaMateriaisComponent);
    fixture.componentRef.setInput('estimativa', {
      codigoMaterial: 'BLOCO',
      nomeMaterial: 'Bloco cerâmico',
      quantidade: 10.2,
      unidade: 'un',
      percentualPerda: 0,
      memoriaCalculo: '',
      componentes: [
        {
          componente: 'Blocos',
          quantidade: 10.2,
          unidade: 'un',
          memoriaCalculo:
            'O recorte está calculado. O espaçamento permanece pendente de validação técnica.',
          metodoPerda: 'NENHUMA_PERDA_CONSIDERADA',
          percentualPerda: null,
          fontePerda: '',
          incidenciaPerda: '',
        },
      ],
      aplicavel: true,
      motivoNaoAplicabilidade: '',
      aviso: '',
    });
    fixture.componentRef.setInput('memoriaAberturas', 'Memória das aberturas.');
    fixture.detectChanges();
  });

  it('apresenta o quantitativo e filtra avisos de validação externa da memória', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('11 un');
    expect(el.textContent).toContain('O recorte está calculado.');
    expect(el.textContent).not.toContain('pendente de validação');
  });

  it('mostra o motivo quando o quantitativo não se aplica', () => {
    fixture.componentRef.setInput('estimativa', {
      codigoMaterial: '',
      nomeMaterial: 'Madeira',
      quantidade: 0,
      unidade: 'm²',
      percentualPerda: 0,
      memoriaCalculo: '',
      componentes: [],
      aplicavel: false,
      motivoNaoAplicabilidade: 'Sem composição.',
      aviso: '',
    });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Sem composição.');
  });

  it('apresenta o consolidado por material e converte volume sem composição para litros', () => {
    fixture.componentRef.setInput('consolidacao', {
      totais: [
        {
          material: 'Concreto usinado bombeável C25',
          unidade: 'm³',
          quantidade: 2.3,
          parcelas: [
            {
              origem: 'Viga V1',
              quantidade: 2.3,
              memoriaCalculo: 'Volume calculado pela seção e pelo vão.',
              fonte: 'Geometria da viga',
              politicaPerdas: 'Sem perda aplicada.',
            },
          ],
        },
      ],
      volumesSemComposicao: [
        {
          elemento: 'Pilar P1',
          volume: 0.003,
          memoriaCalculo: '0,003 m³ de volume geométrico.',
        },
      ],
      limitacao: 'Consumo de concreto ainda sem composição validada.',
    });
    fixture.detectChanges();

    const elemento = fixture.nativeElement as HTMLElement;
    const texto = elemento.textContent ?? '';
    expect(texto).toContain('Montante consolidado por material');
    expect(texto).toContain('Concreto usinado bombeável C252,30 m³');
    expect(texto).toContain('Viga V1: 2,30 m³.');
    expect(texto).toContain('Consumo de concreto ainda sem composição validada.');
    expect(texto).toContain('Pilar P1: 3,00 L.');
    expect(texto).toContain('0.003 m³ × 1000 L/m³.');
  });
});
