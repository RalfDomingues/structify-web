import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder } from '@angular/forms';
import { Subject, throwError } from 'rxjs';

import { PerfisLocaisService, ProjetoLocal } from '../../../core/api/perfis-locais.service';
import { criarFormularioAnalise } from '../formulario-analise/formulario-analise';
import { removerRascunhoProjeto } from './rascunhos-projeto';
import { ProjetosEditor } from './projetos-editor';

describe('ProjetosEditor', () => {
  const projeto: ProjetoLocal = {
    id: 'projeto-teste-editor', usuarioId: 'perfil-teste', nome: 'Parede',
    arquivado: false, criadoEm: '', atualizadoEm: '',
  };

  afterEach(() => {
    removerRascunhoProjeto(projeto.id);
    vi.useRealTimers();
  });

  it('preserva a edição feita enquanto o salvamento está pendente', () => {
    vi.useFakeTimers();
    const resposta = new Subject<{ id: string }>();
    const service = { salvarVersao: vi.fn().mockReturnValue(resposta.asObservable()) } as unknown as PerfisLocaisService;
    const formulario = criarFormularioAnalise(new FormBuilder());
    let revisao = 1;
    formulario.patchValue({ comprimento: 5 });
    const editor = new ProjetosEditor(service, formulario, () => revisao, () => {}, () => {}, () => {});

    editor.salvar({ projeto, recemCriado: false });
    formulario.patchValue({ comprimento: 6 });
    revisao++;
    editor.alteracoesNaoSalvas.set(true);
    resposta.next({ id: 'versao-1' });

    expect(editor.alteracoesNaoSalvas()).toBe(true);
    expect(formulario.controls.comprimento.value).toBe(6);
    expect(localStorage.getItem(`structify.rascunho.${projeto.id}`)).toBeNull();
    expect(service.salvarVersao).toHaveBeenCalledWith(projeto, expect.objectContaining({
      valores: expect.objectContaining({ comprimento: 5 }),
    }), null);
  });

  it('sinaliza conflito de versão ao salvar', () => {
    const service = {
      salvarVersao: vi.fn().mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409 }))),
    } as unknown as PerfisLocaisService;
    const editor = new ProjetosEditor(
      service, criarFormularioAnalise(new FormBuilder()), () => 0, () => {}, () => {}, () => {},
    );

    editor.salvar({ projeto, recemCriado: false });

    expect(editor.estadoSalvar()).toBe('conflito');
  });
});
