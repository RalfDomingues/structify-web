import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EstimativaMateriaisComponent } from './estimativa-materiais';

describe('EstimativaMateriaisComponent', () => {
  let fixture: ComponentFixture<EstimativaMateriaisComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [EstimativaMateriaisComponent] }).compileComponents();
    fixture = TestBed.createComponent(EstimativaMateriaisComponent);
    fixture.componentRef.setInput('estimativa', {
      codigoMaterial: 'BLOCO', nomeMaterial: 'Bloco cerâmico', quantidade: 10.2, unidade: 'un',
      percentualPerda: 0, memoriaCalculo: '', componentes: [{
        componente: 'Blocos', quantidade: 10.2, unidade: 'un',
        memoriaCalculo: 'O recorte está calculado. O espaçamento permanece pendente de validação técnica.',
        metodoPerda: 'NENHUMA_PERDA_CONSIDERADA', percentualPerda: null, fontePerda: '', incidenciaPerda: '',
      }], aplicavel: true,
      motivoNaoAplicabilidade: '', aviso: '',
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
      codigoMaterial: '', nomeMaterial: 'Madeira', quantidade: 0, unidade: 'm²', percentualPerda: 0,
      memoriaCalculo: '', componentes: [], aplicavel: false, motivoNaoAplicabilidade: 'Sem composição.', aviso: '',
    });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Sem composição.');
  });
});
