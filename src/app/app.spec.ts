import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';

import { App } from './app';
import { StatusApiService } from './status-api.service';

describe('App', () => {
  const statusApiServiceMock = {
    verificar: vi.fn(),
  };

  beforeEach(async () => {
    statusApiServiceMock.verificar.mockReturnValue(
      of({
        status: 'UP',
        aplicacao: 'structify-api',
      }),
    );

    await TestBed.configureTestingModule({
      imports: [App],
      providers: [{ provide: StatusApiService, useValue: statusApiServiceMock }],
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
});
