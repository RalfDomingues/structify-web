import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { AnaliseGeometricaService } from './analise-geometrica.service';
import { App } from './app';
import { StatusApiService } from './status-api.service';

describe('App', () => {
  const analiseGeometricaServiceMock = {
    analisar: vi.fn(),
  };

  const statusApiServiceMock = {
    verificar: vi.fn(),
  };

  beforeEach(async () => {
    analiseGeometricaServiceMock.analisar.mockReturnValue(
      of({
        area: 12,
        volume: 1.8,
      }),
    );

    statusApiServiceMock.verificar.mockReturnValue(
      of({
        status: 'UP',
        aplicacao: 'structify-api',
      }),
    );

    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        { provide: AnaliseGeometricaService, useValue: analiseGeometricaServiceMock },
        { provide: StatusApiService, useValue: statusApiServiceMock },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('deve exibir a página inicial do Structify', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Structify');
    expect(compiled.textContent).toContain('Análise preliminar de elementos construtivos');
  });

  it('deve exibir o status quando a API estiver disponível', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(statusApiServiceMock.verificar).toHaveBeenCalled();
    expect(compiled.textContent).toContain('API disponível');
    expect(compiled.textContent).toContain('structify-api');
  });

  it('deve exibir erro quando a API estiver indisponível', async () => {
    statusApiServiceMock.verificar.mockReturnValue(throwError(() => new Error('falha')));

    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.textContent).toContain('API indisponível no momento.');
  });

  it('deve enviar dimensões e exibir área e volume calculados', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await fixture.whenStable();

    const compiled = fixture.nativeElement as HTMLElement;
    const inputs = compiled.querySelectorAll<HTMLInputElement>('input');
    inputs[0].value = '4';
    inputs[0].dispatchEvent(new Event('input'));
    inputs[1].value = '3';
    inputs[1].dispatchEvent(new Event('input'));
    inputs[2].value = '0.15';
    inputs[2].dispatchEvent(new Event('input'));

    compiled.querySelector<HTMLButtonElement>('button[type="submit"]')?.click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(analiseGeometricaServiceMock.analisar).toHaveBeenCalledWith({
      comprimento: 4,
      altura: 3,
      espessura: 0.15,
    });
    expect(compiled.textContent).toContain('12 m²');
    expect(compiled.textContent).toContain('1.8 m³');
  });
});
