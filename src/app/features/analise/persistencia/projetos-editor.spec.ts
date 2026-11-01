import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder } from '@angular/forms';
import { of, Subject, throwError } from 'rxjs';

import {
  PerfisLocaisService,
  ProjetoLocal,
  VersaoProjeto,
} from '../../../core/api/perfis-locais.service';
import { valoresFormularioLimpo } from '../formulario-analise/cenarios-formulario';
import { criarFormularioAnalise } from '../formulario-analise/formulario-analise';
import { removerRascunhoProjeto } from './rascunhos-projeto';
import { ProjetosEditor } from './projetos-editor';

describe('ProjetosEditor', () => {
  const projeto: ProjetoLocal = {
    id: 'projeto-teste-editor',
    usuarioId: 'perfil-teste',
    nome: 'Parede',
    arquivado: false,
    criadoEm: '',
    atualizadoEm: '',
  };

  afterEach(() => {
    removerRascunhoProjeto(projeto.id, projeto.usuarioId);
    vi.useRealTimers();
  });

  it('preserva a edição feita enquanto o salvamento está pendente', () => {
    vi.useFakeTimers();
    const resposta = new Subject<{ id: string }>();
    const service = {
      salvarVersao: vi.fn().mockReturnValue(resposta.asObservable()),
    } as unknown as PerfisLocaisService;
    const formulario = criarFormularioAnalise(new FormBuilder());
    let revisao = 1;
    formulario.patchValue({ comprimento: 5 });
    const editor = new ProjetosEditor(
      service,
      formulario,
      () => revisao,
      () => {},
      () => {},
      () => {},
    );

    editor.salvar({ projeto, recemCriado: false });
    formulario.patchValue({ comprimento: 6 });
    revisao++;
    editor.alteracoesNaoSalvas.set(true);
    resposta.next({ id: 'versao-1' });

    expect(editor.alteracoesNaoSalvas()).toBe(true);
    expect(formulario.controls.comprimento.value).toBe(6);
    expect(
      localStorage.getItem(`structify.rascunho.${projeto.usuarioId}.${projeto.id}`),
    ).toBeNull();
    expect(service.salvarVersao).toHaveBeenCalledWith(
      projeto,
      expect.objectContaining({
        valores: expect.objectContaining({ comprimento: 5 }),
      }),
      null,
    );
  });

  it('sinaliza conflito de versão ao salvar', () => {
    const service = {
      salvarVersao: vi
        .fn()
        .mockReturnValue(throwError(() => new HttpErrorResponse({ status: 409 }))),
    } as unknown as PerfisLocaisService;
    const editor = new ProjetosEditor(
      service,
      criarFormularioAnalise(new FormBuilder()),
      () => 0,
      () => {},
      () => {},
      () => {},
    );

    editor.salvar({ projeto, recemCriado: false });

    expect(editor.estadoSalvar()).toBe('conflito');
  });

  it('ignora a versão tardia do projeto anterior depois de trocar de projeto', () => {
    const versao = (cenarioId: string, comprimento: number): VersaoProjeto => ({
      id: `versao-${cenarioId}`,
      cenarioId,
      numeroVersao: 1,
      versaoPaiId: null,
      autorId: projeto.usuarioId,
      formatoVersao: 1,
      criadoEm: '',
      snapshot: {
        schemaVersion: 1,
        valores: { ...valoresFormularioLimpo('BLOCO_CERAMICO'), comprimento },
        aberturas: [],
      },
    });
    const outroProjeto = { ...projeto, id: 'projeto-mais-recente', nome: 'Outro projeto' };
    const respostas = new Map([
      [projeto.id, new Subject<VersaoProjeto>()],
      [outroProjeto.id, new Subject<VersaoProjeto>()],
    ]);
    const service = {
      obterVersaoAtual: vi
        .fn()
        .mockImplementation((selecionado: ProjetoLocal) =>
          respostas.get(selecionado.id)!.asObservable(),
        ),
    } as unknown as PerfisLocaisService;
    const restaurar = vi.fn();
    const mensagem = vi.fn();
    const editor = new ProjetosEditor(
      service,
      criarFormularioAnalise(new FormBuilder()),
      () => 0,
      restaurar,
      mensagem,
      () => {},
    );

    editor.selecionar(projeto);
    editor.selecionar(outroProjeto);
    respostas.get(outroProjeto.id)!.next(versao(outroProjeto.id, 6));
    respostas.get(projeto.id)!.next(versao(projeto.id, 5));

    expect(editor.projetoAtivoId).toBe(outroProjeto.id);
    expect(restaurar).toHaveBeenCalledTimes(1);
    expect(restaurar.mock.calls[0][0].valores.comprimento).toBe(6);
    expect(restaurar.mock.calls[0][1]).toBe(true);
    expect(mensagem).not.toHaveBeenCalled();
  });
  it('ignora resposta antiga ao abrir duas versões em sequência', () => {
    const versao = (id: string, comprimento: number): VersaoProjeto => ({
      id,
      cenarioId: projeto.id,
      numeroVersao: comprimento,
      versaoPaiId: null,
      autorId: projeto.usuarioId,
      formatoVersao: 1,
      criadoEm: '',
      snapshot: {
        schemaVersion: 1,
        valores: { ...valoresFormularioLimpo('BLOCO_CERAMICO'), comprimento },
        aberturas: [],
      },
    });
    const primeira = versao('primeira', 5);
    const segunda = versao('segunda', 6);
    const respostas = new Map([
      [primeira.id, new Subject<VersaoProjeto>()],
      [segunda.id, new Subject<VersaoProjeto>()],
    ]);
    const service = {
      obterVersaoAtual: vi.fn().mockReturnValue(of(versao('base', 4))),
      selecionarVersao: vi
        .fn()
        .mockImplementation((_: ProjetoLocal, id: string) => respostas.get(id)!.asObservable()),
    } as unknown as PerfisLocaisService;
    const comprimentos: Array<number | null> = [];
    const confirmadas: string[] = [];
    const editor = new ProjetosEditor(
      service,
      criarFormularioAnalise(new FormBuilder()),
      () => 0,
      (conteudo) => comprimentos.push(conteudo.valores.comprimento),
      () => {},
      () => {},
    );
    editor.selecionar(projeto);
    editor.carregarVersao(primeira, () => confirmadas.push('primeira'));
    editor.carregarVersao(segunda, () => confirmadas.push('segunda'));
    respostas.get('segunda')!.next(segunda);
    respostas.get('primeira')!.next(primeira);

    expect(comprimentos).toEqual([4, 6]);
    expect(confirmadas).toEqual(['segunda']);
  });

  it('mantém a versão exibida quando a API retorna um snapshot incompatível', () => {
    const base: VersaoProjeto = {
      id: 'base',
      cenarioId: projeto.id,
      numeroVersao: 1,
      versaoPaiId: null,
      autorId: projeto.usuarioId,
      formatoVersao: 1,
      criadoEm: '',
      snapshot: {
        schemaVersion: 1,
        valores: valoresFormularioLimpo('BLOCO_CERAMICO'),
        aberturas: [],
      },
    };
    const service = {
      obterVersaoAtual: vi.fn().mockReturnValue(of(base)),
      selecionarVersao: vi
        .fn()
        .mockReturnValue(of({ ...base, snapshot: { schemaVersion: 2, paredes: [] } })),
    } as unknown as PerfisLocaisService;
    const restaurar = vi.fn();
    const mensagem = vi.fn();
    const confirmar = vi.fn();
    const editor = new ProjetosEditor(
      service,
      criarFormularioAnalise(new FormBuilder()),
      () => 0,
      restaurar,
      mensagem,
      () => {},
    );
    editor.selecionar(projeto);
    editor.carregarVersao(base, confirmar);

    expect(restaurar).toHaveBeenCalledTimes(1);
    expect(confirmar).not.toHaveBeenCalled();
    expect(editor.estadoSalvar()).toBe('erro');
    expect(mensagem).toHaveBeenCalledWith(expect.stringContaining('incompatíveis'));
  });
});
