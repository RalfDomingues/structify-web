import { TestBed } from '@angular/core/testing';
import { AvisosPosicionamentoFachada3dComponent } from './avisos-posicionamento-fachada-3d';

describe('AvisosPosicionamentoFachada3dComponent', () => {
  it('mantém a região de encaixe anunciável mesmo sem aviso ativo', async () => {
    const fixture = TestBed.createComponent(AvisosPosicionamentoFachada3dComponent);
    await fixture.whenStable();

    const raiz = fixture.nativeElement as HTMLElement;
    expect(raiz.querySelectorAll('[role="status"]')).toHaveLength(0);
    expect(raiz.querySelector('.avisos-encaixe')?.getAttribute('aria-live')).toBe('polite');
    expect(raiz.querySelector('.encaixe')?.classList.contains('inativo')).toBe(true);
  });

  it('anuncia a instrução de parede e o aviso independente como status distintos', async () => {
    const fixture = TestBed.createComponent(AvisosPosicionamentoFachada3dComponent);
    fixture.componentRef.setInput('adicionandoParede', true);
    fixture.componentRef.setInput('avisoPosicionamento', 'A parede não pode cruzar a abertura.');
    await fixture.whenStable();

    const statuses = [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll('[role="status"]'),
    ];
    expect(statuses).toHaveLength(2);
    expect(statuses[0].textContent).toContain('Pressione Escape');
    expect(statuses[1].textContent?.trim()).toBe('A parede não pode cruzar a abertura.');
  });

  it.each([
    {
      inputs: { nivelLajeAtivo: true, profundidadeLajeAtiva: true },
      mensagem: 'Altura e ponta alinhadas à laje; encaixe ao soltar.',
    },
    {
      inputs: { profundidadeLajeAtiva: true },
      mensagem: 'Ponta alinhada à borda da laje; encaixe ao soltar.',
    },
    { inputs: { nivelLajeAtivo: true }, mensagem: 'Parede alinhada à face inferior da laje.' },
    {
      inputs: { alturaReferenciaAtiva: 'Parede alinhada ao topo da viga.' },
      mensagem: 'Parede alinhada ao topo da viga.',
    },
  ] as const)(
    'apresenta a orientação correspondente ao estado $mensagem',
    async ({ inputs, mensagem }) => {
      const fixture = TestBed.createComponent(AvisosPosicionamentoFachada3dComponent);
      for (const [nome, valor] of Object.entries(inputs))
        fixture.componentRef.setInput(nome, valor);
      await fixture.whenStable();

      const orientacoes = [...(fixture.nativeElement as HTMLElement).querySelectorAll('.encaixe')];
      expect(orientacoes[1].textContent?.trim()).toBe(mensagem);
      expect(orientacoes[1].classList.contains('inativo')).toBe(false);
    },
  );
});
