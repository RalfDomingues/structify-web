import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { RuntimeVistaCargas3d } from './runtime-vista-cargas-3d';
import { VistaCargas3dComponent } from './vista-cargas-3d';

describe('VistaCargas3dComponent', () => {
  it('informa no estado acessível quando a inicialização do runtime falha', async () => {
    const iniciar = vi.spyOn(RuntimeVistaCargas3d.prototype, 'iniciar').mockImplementation(() => {
      throw new Error('falha simulada de inicialização');
    });
    const fixture = TestBed.createComponent(VistaCargas3dComponent);
    fixture.componentRef.setInput('cena', {
      elementos: [],
      vinculos: [],
      parcelasCarga: [],
      elementoInicialSelecionadoId: '',
    });
    fixture.componentRef.setInput('configuracao', {
      comprimento: 4,
      altura: 3,
      espessura: 0.12,
      material: 'concreto',
      portas: 0,
      janelas: 0,
    });
    fixture.componentRef.setInput('elementoSelecionadoId', '');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const status = fixture.nativeElement.querySelector('[role="status"]') as HTMLElement | null;
    expect(iniciar).toHaveBeenCalledOnce();
    expect(status?.textContent?.trim(), fixture.nativeElement.innerHTML).toBe(
      'A vista 3D não pôde ser iniciada neste navegador. Use a vista 2D.',
    );
    fixture.destroy();
  });
});
