import { TestBed } from '@angular/core/testing';
import type { AberturaFachadaPreview } from '../modelo-fachada-preview';
import { StatusEditorFachada3dComponent } from './status-editor-fachada-3d';

describe('StatusEditorFachada3dComponent', () => {
  it('expõe seleção, aviso e fallback como estados acessíveis distintos', () => {
    const fixture = TestBed.createComponent(StatusEditorFachada3dComponent);
    const abertura: AberturaFachadaPreview = {
      tipo: 'JANELA',
      indiceControle: 1,
      identificacao: 'Janela 2',
      largura: 1.2,
      altura: 1,
      centroHorizontal: 2,
      distanciaPiso: 0.8,
      distanciaPisoFormatada: '0,8 m',
      posicao: '2 m da esquerda',
      reservaElementosLocais: null,
      estiloZonaReserva: {},
      estilo: {},
    };
    fixture.componentRef.setInput('aberturaSelecionada', abertura);
    fixture.componentRef.setInput('avisoEdicao', 'A edição 3D está indisponível.');
    fixture.componentRef.setInput('falha', true);
    fixture.detectChanges();

    const raiz = fixture.nativeElement as HTMLElement;
    const mensagens = Array.from(raiz.querySelectorAll<HTMLElement>('[role="status"]')).map(
      (element) => element.textContent?.replace(/\s+/g, ' ').trim(),
    );

    expect(mensagens).toEqual([
      'Janela 2 · 1.2 × 1 m selecionada',
      'A edição 3D está indisponível.',
      'Não foi possível iniciar a vista 3D neste navegador. Use a vista 2D.',
    ]);
  });

  it('remove o fallback acessível quando a falha deixa de existir', () => {
    const fixture = TestBed.createComponent(StatusEditorFachada3dComponent);
    fixture.componentRef.setInput('falha', true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.falha')?.textContent).toContain('Use a vista 2D.');

    fixture.componentRef.setInput('falha', false);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.falha')).toBeNull();
  });
});
