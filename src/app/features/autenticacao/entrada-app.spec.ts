import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { App } from '../../app';
import { PerfisLocaisService } from '../../core/api/perfis-locais.service';
import { SessaoService } from '../../core/api/sessao.service';
import { EntradaAppComponent } from './entrada-app';

@Component({ selector: 'app-ferramenta', template: '<p>Ferramenta de análise</p>' })
class FerramentaFalsa {}

describe('EntradaAppComponent', () => {
  function preparar() {
    const conta = signal<{ id: string; nome: string; email: string } | null>(null);
    const sessao = {
      conta,
      carregando: signal(false),
      restaurar: vi.fn().mockReturnValue(of(null)),
      entrar: vi.fn().mockReturnValue(of({ id: 'conta-1', nome: 'Ana', email: 'ana@exemplo.com' })),
      cadastrar: vi
        .fn()
        .mockReturnValue(of({ id: 'conta-1', nome: 'Ana', email: 'ana@exemplo.com' })),
      sair: vi.fn().mockImplementation(() => {
        conta.set(null);
        return of(undefined);
      }),
      trocarSenha: vi.fn().mockReturnValue(of(undefined)),
    };
    const perfis = { limparConta: vi.fn() };
    TestBed.configureTestingModule({
      providers: [
        { provide: SessaoService, useValue: sessao },
        { provide: PerfisLocaisService, useValue: perfis },
      ],
    });
    TestBed.overrideComponent(EntradaAppComponent, {
      remove: { imports: [App] },
      add: { imports: [FerramentaFalsa] },
    });
    const fixture = TestBed.createComponent(EntradaAppComponent);
    fixture.detectChanges();
    return { fixture, sessao, conta };
  }

  function preencher(elemento: HTMLElement, seletor: string, valor: string) {
    const campo = elemento.querySelector<HTMLInputElement>(seletor)!;
    campo.value = valor;
    campo.dispatchEvent(new Event('input', { bubbles: true }));
  }

  it('impede envio inválido e chama login quando o formulário está completo', async () => {
    const { fixture, sessao } = preparar();
    await fixture.whenStable();
    fixture.detectChanges();
    const elemento = fixture.nativeElement as HTMLElement;
    const botao = () => elemento.querySelector<HTMLButtonElement>('button.principal')!;
    expect(botao().disabled).toBe(true);
    preencher(elemento, '#email-conta', 'ana@exemplo.com');
    preencher(elemento, '#senha-conta', 'senha-segura-123');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(botao().disabled).toBe(false);
    botao().click();
    expect(sessao.entrar).toHaveBeenCalledExactlyOnceWith('ana@exemplo.com', 'senha-segura-123');
    fixture.destroy();
  });

  it('exige nome e senha longa no cadastro e volta ao login após sessão expirada', async () => {
    const { fixture, conta } = preparar();
    await fixture.whenStable();
    const elemento = fixture.nativeElement as HTMLElement;
    elemento.querySelector<HTMLButtonElement>('button.alternar')!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    preencher(elemento, '#nome-conta', 'Ana');
    preencher(elemento, '#email-conta', 'ana@exemplo.com');
    preencher(elemento, '#senha-conta', 'curta');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(elemento.querySelector<HTMLButtonElement>('button.principal')!.disabled).toBe(true);
    preencher(elemento, '#senha-conta', 'senha-segura-123');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(elemento.querySelector<HTMLButtonElement>('button.principal')!.disabled).toBe(false);
    conta.set({ id: 'conta-1', nome: 'Ana', email: 'ana@exemplo.com' });
    fixture.detectChanges();
    expect(elemento.textContent).toContain('Ferramenta de análise');
    conta.set(null);
    fixture.detectChanges();
    expect(elemento.textContent).toContain('Criar conta');
    fixture.destroy();
  });

  it('exibe a ferramenta sem uma barra de conta separada', () => {
    const { fixture, conta, sessao } = preparar();
    conta.set({ id: 'conta-1', nome: 'Ana', email: 'ana@exemplo.com' });
    fixture.detectChanges();
    const elemento = fixture.nativeElement as HTMLElement;
    expect(elemento.textContent).toContain('Ferramenta de análise');
    expect(elemento.querySelector('.barra-conta')).toBeNull();
    expect(sessao.sair).not.toHaveBeenCalled();
    fixture.destroy();
  });

  it('não renova a sessão a cada minuto sem atividade do usuário', () => {
    vi.useFakeTimers();
    try {
      const { fixture, conta, sessao } = preparar();
      conta.set({ id: 'conta-1', nome: 'Ana', email: 'ana@exemplo.com' });
      const chamadasAoAbrir = sessao.restaurar.mock.calls.length;

      vi.advanceTimersByTime(60_000);

      expect(sessao.restaurar).toHaveBeenCalledTimes(chamadasAoAbrir);
      fixture.destroy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('renova a sessão quando há atividade recente e a verificação periódica vence', () => {
    vi.useFakeTimers();
    try {
      const { fixture, conta, sessao } = preparar();
      conta.set({ id: 'conta-1', nome: 'Ana', email: 'ana@exemplo.com' });
      const chamadasAoAbrir = sessao.restaurar.mock.calls.length;
      document.dispatchEvent(new Event('pointerdown'));

      vi.advanceTimersByTime(60_000);

      expect(sessao.restaurar).toHaveBeenCalledTimes(chamadasAoAbrir + 1);
      fixture.destroy();
    } finally {
      vi.useRealTimers();
    }
  });
});
