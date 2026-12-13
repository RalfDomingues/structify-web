import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import * as THREE from 'three';

import { EditorFachada3dComponent } from './editor-fachada-3d';
import { FachadaPreviewComponent } from './fachada-preview';
import { pilarCobreVisualmenteEditor } from './geometria-pilares-adicionais-editor';
import {
  RuntimeEditorFachada3d,
  type EventosRuntimeEditorFachada3d,
} from './runtime-editor-fachada-3d';

describe('FachadaPreviewComponent', () => {
  function criarComponente() {
    const fixture = TestBed.createComponent(FachadaPreviewComponent);
    const entradas = {
      preverPosicaoAbertura: (_indice: number, centro: number, base: number) => ({ centro, base }),
      podeInserirAberturaNoPonto: () => true,
      modelo: {
        contextoProjeto: 'projeto:versao',
        avisoEdicao: '',
        visualizacaoValida: true,
        paredeMadeira: false,
        paredeConcreto: false,
        proporcaoParede: '2 / 1',
        aberturas: [
          {
            tipo: 'PORTA' as const,
            indiceControle: 0,
            largura: 0.8,
            altura: 2.1,
            centroHorizontal: 2,
            distanciaPiso: 0,
            reservaElementosLocais: null,
            estiloZonaReserva: {},
            estilo: {},
            identificacao: 'Porta 1',
            posicao: '1 m',
            distanciaPisoFormatada: '0 m',
          },
        ],
        pilares: [],
        lajeConfigurada: false,
        alturaLaje: '0%',
        vigaConfigurada: false,
        pilarConfigurado: false,
        nomeMaterial: 'Bloco cerâmico',
        espessura: '9 cm',
        comprimentoParede: 4,
        alturaParede: 3,
        espessuraMetros: 0.14,
        larguraVigaMetros: 0.45,
        profundidadeLajeMetros: 2,
        espessuraLajeMetros: 0.15,
      },
    };
    Object.entries(entradas).forEach(([nome, valor]) => fixture.componentRef.setInput(nome, valor));
    fixture.detectChanges();
    return fixture;
  }

  it('deve apresentar o modelo visual recebido', () => {
    const fixture = criarComponente();
    expect(fixture.nativeElement.textContent).toContain('Bloco cerâmico');
    expect(fixture.nativeElement.querySelectorAll('.abertura-visual')).toHaveLength(1);
  });

  it('renderiza em 2D as faixas físicas preparadas para a parede selecionada', () => {
    const fixture = criarComponente();
    const modeloPrincipal = {
      ...fixture.componentInstance.modelo(),
      comprimentoParede: 4,
      alturaParede: 2.8,
      espessuraMetros: 0.14,
      pilarConfigurado: true,
      pilares: [
        { indice: 1, estilo: { left: '0%', width: '6.25%' } },
        { indice: 2, estilo: { left: '46.875%', width: '6.25%' } },
        { indice: 3, estilo: { left: '93.75%', width: '6.25%' } },
      ],
    };
    const paredeSobreposta = {
      id: 20,
      eixo: 'Z',
      inicioX: 0,
      inicioZ: 0,
      fimX: 4,
      fimZ: 0,
      baseY: 0,
      altura: 2.8,
      espessura: 0.14,
      sentido: 1,
      valores: {
        codigoMaterial: 'BLOCO_CERAMICO',
        pilar: { incluir: true, menorDimensao: 25, unidadeMenorDimensao: 'cm' },
      },
      aberturas: [],
    };
    fixture.componentRef.setInput('modelo3d', modeloPrincipal);
    fixture.componentRef.setInput('paredesAdicionais', [paredeSobreposta]);
    fixture.componentRef.setInput('paredeAtivaId', paredeSobreposta.id);
    fixture.detectChanges();

    expect(fixture.componentInstance.pilaresVisuais()).toHaveLength(2);
    expect(fixture.nativeElement.querySelectorAll('.pilar-visual')).toHaveLength(2);
  });

  it('alterna a edição entre as vistas 2D e 3D', async () => {
    const fixture = criarComponente();
    const alternador = fixture.nativeElement.querySelector('[aria-label="Modo de visualização"]');
    expect(alternador.textContent).toContain('Editar em 2D');
    expect(alternador.textContent).toContain('Editar em 3D');
    alternador.querySelectorAll('button')[1].click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.componentInstance.modo3d()).toBe(true);
    expect(fixture.nativeElement.querySelector('app-editor-fachada-3d')).not.toBeNull();
  });

  it('mostra alternativa 2D e limpa recursos após falha parcial ao iniciar o runtime 3D', async () => {
    const ponteiroPressionado = vi.fn();
    const iniciar = vi
      .spyOn(RuntimeEditorFachada3d.prototype, 'iniciar')
      .mockImplementation(function (
        this: RuntimeEditorFachada3d,
        canvas,
        eventos: EventosRuntimeEditorFachada3d,
      ) {
        const eventosParciais = { ...eventos, ponteiroPressionado };
        const runtimeParcial = this as unknown as {
          canvas?: HTMLCanvasElement;
          eventos?: EventosRuntimeEditorFachada3d;
        };
        runtimeParcial.canvas = canvas;
        runtimeParcial.eventos = eventosParciais;
        canvas.addEventListener('pointerdown', ponteiroPressionado, true);
        throw new Error('WebGL indisponível');
      });
    const desconectar = vi.spyOn(RuntimeEditorFachada3d.prototype, 'desconectar');
    const liberarRenderizador = vi.spyOn(RuntimeEditorFachada3d.prototype, 'liberarRenderizador');
    const fixture = criarComponente();
    fixture.componentInstance.modo3d.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const canvas = fixture.nativeElement.querySelector('canvas') as HTMLCanvasElement;
    canvas.dispatchEvent(new Event('pointerdown'));
    expect(iniciar).toHaveBeenCalledOnce();
    await fixture.whenRenderingDone();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'Não foi possível iniciar a vista 3D neste navegador. Use a vista 2D.',
    );
    expect(ponteiroPressionado).not.toHaveBeenCalled();
    expect(desconectar).toHaveBeenCalledOnce();
    expect(liberarRenderizador).toHaveBeenCalledOnce();

    expect(() => fixture.destroy()).not.toThrow();
    expect(desconectar).toHaveBeenCalledTimes(2);
    expect(liberarRenderizador).toHaveBeenCalledTimes(2);
  });

  it('encaminha as operações do editor 3D para os mesmos eventos do editor 2D', async () => {
    const fixture = criarComponente();
    const emitirInsercao = vi.spyOn(fixture.componentInstance.inserirAbertura, 'emit');
    const emitirExclusao = vi.spyOn(fixture.componentInstance.excluirAbertura, 'emit');
    const emitirPosicao = vi.spyOn(fixture.componentInstance.posicionarAbertura, 'emit');
    const emitirDimensoes = vi.spyOn(fixture.componentInstance.alterarDimensoes, 'emit');
    fixture.componentInstance.modo3d.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const editor = fixture.debugElement.query(By.directive(EditorFachada3dComponent))
      .componentInstance as EditorFachada3dComponent;

    editor.inserirAbertura.emit({ tipo: 'JANELA', centroHorizontal: 2, centroVertical: 1.4 });
    editor.excluirAbertura.emit(0);
    editor.posicionarAbertura.emit({ indice: 0, centro: 2.2, base: 0.8 });
    editor.alterarDimensoes.emit({ alvo: 'PAREDE', indice: null, largura: 4.2, altura: 3 });

    expect(emitirInsercao).toHaveBeenCalledWith({
      tipo: 'JANELA',
      centroHorizontal: 2,
      centroVertical: 1.4,
    });
    expect(emitirExclusao).toHaveBeenCalledWith(0);
    expect(emitirPosicao).toHaveBeenCalledWith({ indice: 0, centro: 2.2, base: 0.8 });
    expect(emitirDimensoes).toHaveBeenCalledWith({
      alvo: 'PAREDE',
      indice: null,
      largura: 4.2,
      altura: 3,
    });
  });

  it('oferece inserção e exclusão pelo menu de contexto do editor 3D', async () => {
    const fixture = criarComponente();
    const emitirInsercao = vi.spyOn(fixture.componentInstance.inserirAbertura, 'emit');
    const emitirExclusao = vi.spyOn(fixture.componentInstance.excluirAbertura, 'emit');
    fixture.componentInstance.modo3d.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const editor = fixture.debugElement.query(By.directive(EditorFachada3dComponent))
      .componentInstance as any;

    editor.menuContexto.set({
      alvo: 'PAREDE',
      x: 20,
      y: 30,
      origemX: 20,
      origemY: 30,
      centroHorizontal: 1.4,
      centroVertical: 1.6,
    });
    fixture.detectChanges();
    [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>(
        '.menu-contexto button',
      ),
    ]
      .find((botao) => botao.textContent?.includes('Inserir janela'))!
      .click();
    expect(emitirInsercao).toHaveBeenCalledWith({
      tipo: 'JANELA',
      centroHorizontal: 1.4,
      centroVertical: 1.6,
    });
    expect(editor.menuContexto()).toBeNull();

    editor.menuContexto.set({ alvo: 'ABERTURA', x: 20, y: 30, indice: 0 });
    fixture.detectChanges();
    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLButtonElement>('.menu-contexto button')!
      .click();
    expect(emitirExclusao).toHaveBeenCalledWith(0);
  });

  it('encaminha a exclusão por teclado para a parede secundária ativa', async () => {
    const fixture = criarComponente();
    fixture.componentRef.setInput('paredeAtivaId', 27);
    const excluirPrincipal = vi.spyOn(fixture.componentInstance.excluirAbertura, 'emit');
    const excluirSecundaria = vi.spyOn(fixture.componentInstance.excluirAberturaAdicional, 'emit');
    fixture.componentInstance.modo3d.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const editor = fixture.debugElement.query(By.directive(EditorFachada3dComponent))
      .componentInstance as any;

    editor.aberturaSelecionada.set(0);
    editor.excluirSelecionada();

    expect(excluirSecundaria).toHaveBeenCalledWith({ paredeId: 27, indice: 0 });
    expect(excluirPrincipal).not.toHaveBeenCalled();
  });

  it('encerra o posicionamento ao descartar a prévia de parede', async () => {
    const fixture = criarComponente();
    fixture.componentInstance.modo3d.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const editor = fixture.debugElement.query(By.directive(EditorFachada3dComponent))
      .componentInstance as any;
    editor.adicionandoParede.set(true);
    editor.inicioParede.set(true);

    editor.descartarPreviaParede();

    expect(editor.adicionandoParede()).toBe(false);
    expect(editor.inicioParede()).toBe(false);
  });

  it('mantém o descarte disponível e encerra a ferramenta após confirmar a parede', async () => {
    const fixture = criarComponente();
    fixture.componentInstance.modo3d.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const editor = fixture.debugElement.query(By.directive(EditorFachada3dComponent))
      .componentInstance as any;
    editor.iniciarAdicionarParede();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Descartar prévia');
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain(
      'Parar posicionamento',
    );
    editor.fluxoInsercaoParede.gesto = {
      eixo: 'Z',
      inicio: new THREE.Vector3(1, 0, 0),
      fim: new THREE.Vector3(1.5, 0, 0),
      comprimento: 0.5,
      altura: 2.8,
      espessura: 0.15,
      normal: new THREE.Vector3(0, 0, 1),
      sentido: 1,
      limiteMin: 0,
      limiteMax: 4,
      reservas: [],
      pilares: [],
      profundidadeFace: 0,
      sobreParedeOriginal: false,
    };
    editor.inicioParede.set(true);

    editor.confirmarParedePosicionada();

    expect(editor.adicionandoParede()).toBe(false);
    expect(editor.inicioParede()).toBe(false);
  });

  it('mostra adicionar parede no menu da viga e desenha material e aberturas da nova parede', async () => {
    const fixture = criarComponente();
    fixture.componentInstance.modo3d.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const editor = fixture.debugElement.query(By.directive(EditorFachada3dComponent))
      .componentInstance as any;
    editor.menuContexto.set({ alvo: 'APOIO', x: 20, y: 30, origemX: 20, origemY: 30 });
    fixture.detectChanges();
    expect(
      (fixture.nativeElement as HTMLElement).querySelector('.menu-contexto')?.textContent,
    ).toContain('Adicionar parede');

    const malha = editor.estadoCena.criarMalhaParedeAdicional(
      {
        id: 1,
        eixo: 'Z',
        inicioX: 1,
        inicioZ: 0,
        fimX: 5,
        fimZ: 0,
        baseY: 0,
        altura: 2.8,
        espessura: 0.15,
        sentido: 1,
        valores: { codigoMaterial: 'BLOCO_CONCRETO' },
        aberturas: [
          {
            tipo: 'JANELA',
            largura: 1,
            unidadeLargura: 'm',
            altura: 1,
            unidadeAltura: 'm',
            centroHorizontal: 2,
            distanciaPiso: 0.8,
            unidadeDistanciaPiso: 'm',
          },
        ],
      },
      editor.modelo(),
      editor.paredesAdicionais(),
      1,
    );
    expect((malha.material as THREE.MeshStandardMaterial).color.getHex()).toBe(0xadb6b9);
    malha.updateMatrixWorld(true);
    const lancarRaio = (x: number, y: number) =>
      new THREE.Raycaster(new THREE.Vector3(x, y, 1), new THREE.Vector3(0, 0, -1)).intersectObject(
        malha,
        false,
      ).length;
    // A parede mede 4 × 2,8 m; a janela de 1 × 1 m tem centro local (2; 1,3).
    // O raio atravessa o vão, enquanto o ponto sólido vizinho continua atingindo a malha.
    expect(lancarRaio(3, 1.3)).toBe(0);
    expect(lancarRaio(3.4, 1.3)).toBe(0);
    expect(lancarRaio(3, 1.7)).toBe(0);
    expect(lancarRaio(1.5, 1.3)).toBeGreaterThan(0);
    const abertura = malha.children.find((filho: THREE.Object3D) => filho.children.length > 5)!;
    expect(abertura.position.x).toBe(1.5);
    expect(abertura.children.length).toBeGreaterThan(5);
    expect(
      malha.children.some(
        (filho: THREE.Object3D) =>
          filho.userData['acao']?.tipo === 'REDIMENSIONAR_PAREDE_ADICIONAL',
      ),
    ).toBe(true);
  });

  it('desenha a viga e os pilares configurados na parede secundária', async () => {
    const fixture = criarComponente();
    fixture.componentInstance.modo3d.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const editor = fixture.debugElement.query(By.directive(EditorFachada3dComponent))
      .componentInstance as any;
    const dados = {
      id: 2,
      eixo: 'Z' as const,
      inicioX: 1,
      inicioZ: 0,
      fimX: 5,
      fimZ: 0,
      baseY: 0,
      altura: 2.8,
      espessura: 0.15,
      sentido: 1,
      valores: {
        codigoMaterial: 'BLOCO_CONCRETO',
        pilar: { incluir: true, menorDimensao: 20, unidadeMenorDimensao: 'cm' },
        viga: { largura: 20, unidadeLargura: 'cm' },
      },
      aberturas: [],
    };
    editor.estadoCena.prepararPilaresCompartilhados(editor.modelo(), [dados]);
    const malha = editor.estadoCena.criarMalhaParedeAdicional(dados, editor.modelo(), [dados], 1);
    expect(
      malha.children.filter((filho: THREE.Object3D) => filho.userData['acao']?.tipo === 'PILAR'),
    ).toHaveLength(2);
    expect(
      malha.children.filter((filho: THREE.Object3D) => filho.userData['acao']?.tipo === 'VIGA'),
    ).toHaveLength(1);
  });

  it('preserva a altura integral do pilar secundário junto da laje', async () => {
    const fixture = criarComponente();
    const modelo = fixture.componentInstance.modelo();
    fixture.componentRef.setInput('modelo', {
      ...modelo,
      lajeConfigurada: true,
      profundidadeLajeMetros: 4,
      espessuraLajeMetros: 0.15,
    });
    fixture.componentInstance.modo3d.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const editor = fixture.debugElement.query(By.directive(EditorFachada3dComponent))
      .componentInstance as any;
    const dados = {
      id: 2,
      eixo: 'X' as const,
      inicioX: 2,
      inicioZ: -0.07,
      fimX: 2,
      fimZ: -3.07,
      baseY: 0,
      altura: 3,
      espessura: 0.14,
      sentido: -1,
      valores: {
        codigoMaterial: 'BLOCO_CERAMICO',
        pilar: { incluir: true, menorDimensao: 20, unidadeMenorDimensao: 'cm' },
      },
      aberturas: [],
    };
    editor.estadoCena.prepararPilaresCompartilhados(editor.modelo(), [dados]);
    const malha = editor.estadoCena.criarMalhaParedeAdicional(dados, editor.modelo(), [dados], 1);
    const pilares = malha.children.filter(
      (filho: THREE.Object3D) => filho.userData['acao']?.tipo === 'PILAR',
    ) as THREE.Mesh[];
    expect(pilares).toHaveLength(1);
    expect(
      pilares.every((pilar) => (pilar.geometry as THREE.BoxGeometry).parameters.height === 3),
    ).toBe(true);
    expect(editor.estadoCena.encontrosPilares).toEqual(
      expect.arrayContaining([expect.objectContaining({ x: 2, z: 0, base: 0, altura: 3 })]),
    );
  });

  it('redimensiona a parede secundária ao arrastar a alça e envia as novas medidas', async () => {
    const fixture = criarComponente();
    fixture.componentInstance.modo3d.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const editor = fixture.debugElement.query(By.directive(EditorFachada3dComponent))
      .componentInstance as any;
    const parede = new THREE.Mesh();
    editor.fluxoGestosParedesAdicionais.gestoParede = {
      parede,
      comprimento: 4,
      altura: 3,
      dados: {
        id: 2,
        eixo: 'Z',
        inicioX: 0,
        fimX: 4,
        inicioZ: -2,
        fimZ: -2,
        espessura: 0.14,
        sentido: 1,
      },
      inicioX: 4,
      inicioY: 3,
      inversaInicial: new THREE.Matrix4(),
      plano: new THREE.Plane(),
      larguraNova: 4,
      alturaNova: 3,
    };
    vi.spyOn(editor.consultasInteracao, 'intersectarPlanoTransformado').mockReturnValue(
      new THREE.Vector3(5, 3.5, 0),
    );
    const emitir = vi.spyOn(editor.alterarDimensoes, 'emit');
    editor.pointerMove({ clientX: 0, clientY: 0 } as PointerEvent);
    expect(parede.scale.x).toBeCloseTo(1.25);
    expect(parede.scale.y).toBeCloseTo(3.5 / 3);
    editor.pointerUp({ button: 0, pointerId: 1 } as PointerEvent);
    expect(emitir).toHaveBeenCalledWith({ alvo: 'PAREDE', indice: null, largura: 5, altura: 3.5 });
  });

  it('cancela e libera o redimensionamento 3D sem descartar a prévia de parede', async () => {
    const fixture = criarComponente();
    fixture.componentInstance.modo3d.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const editor = fixture.debugElement.query(By.directive(EditorFachada3dComponent))
      .componentInstance as any;
    const runtime = editor.runtime;
    const controlesOriginais = runtime.controls;
    const renderizadorOriginal = runtime.renderer;
    const cenaOriginal = runtime.scene;
    const cameraOriginal = runtime.camera;
    const controles = { enabled: false };
    const liberarCaptura = vi.fn();
    runtime.controls = controles;
    runtime.renderer = {
      domElement: {
        hasPointerCapture: vi.fn(() => true),
        releasePointerCapture: liberarCaptura,
      },
    } as any;
    runtime.scene = undefined;
    runtime.camera = undefined;
    const parede = new THREE.Mesh();
    parede.scale.set(1.25, 1.5, 1);
    editor.fluxoGestosParedesAdicionais.gestoParede = {
      parede,
      comprimento: 4,
      altura: 3,
      dados: {
        id: 2,
        eixo: 'Z',
        inicioX: 0,
        fimX: 4,
        inicioZ: -2,
        fimZ: -2,
        espessura: 0.14,
        sentido: 1,
      },
      inicioX: 4,
      inicioY: 3,
      inversaInicial: new THREE.Matrix4(),
      plano: new THREE.Plane(),
      larguraNova: 5,
      alturaNova: 4.5,
    };
    editor.arrastando.set(true);
    editor.encaixeAtivo.set('parede 2');
    editor.pointerCancel({ pointerId: 17 } as PointerEvent);

    expect(parede.scale.toArray()).toEqual([1, 1, 1]);
    expect(editor.fluxoGestosParedesAdicionais.gestoParede).toBeNull();
    expect(editor.arrastando()).toBe(false);
    expect(editor.encaixeAtivo()).toBe('');
    expect(controles.enabled).toBe(true);
    expect(liberarCaptura).toHaveBeenCalledWith(17);

    const previaParede = { inicio: new THREE.Vector3(), atual: new THREE.Vector3(2, 0, -1) };
    editor.fluxoInsercaoParede.gesto = previaParede;
    editor.fluxoInsercaoParede.arrastandoPrevia = true;
    controles.enabled = false;
    liberarCaptura.mockClear();
    editor.pointerCancel({ pointerId: 18 } as PointerEvent);

    expect(editor.fluxoInsercaoParede.gesto).toBe(previaParede);
    expect(editor.fluxoInsercaoParede.arrastandoPreviaAtiva).toBe(false);
    expect(controles.enabled).toBe(true);
    expect(liberarCaptura).toHaveBeenCalledWith(18);
    runtime.controls = controlesOriginais;
    runtime.renderer = renderizadorOriginal;
    runtime.scene = cenaOriginal;
    runtime.camera = cameraOriginal;
  });

  it('indica a borda da laje durante o arraste e ajusta a profundidade ao soltar', async () => {
    const fixture = criarComponente();
    const modelo = fixture.componentInstance.modelo();
    fixture.componentRef.setInput('modelo', {
      ...modelo,
      comprimentoParede: 4.468,
      alturaParede: 2.364,
      espessuraMetros: 0.09,
      lajeConfigurada: true,
      profundidadeLajeMetros: 2,
    });
    fixture.componentInstance.modo3d.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const editor = fixture.debugElement.query(By.directive(EditorFachada3dComponent))
      .componentInstance as any;
    const malha = new THREE.Mesh();
    editor.fluxoGestosParedesAdicionais.gestoParede = {
      parede: malha,
      comprimento: 1.8,
      altura: 2.364,
      dados: {
        id: 1,
        eixo: 'X',
        inicioX: 4.346,
        fimX: 4.346,
        inicioZ: -0.045,
        fimZ: -1.845,
        baseY: 0,
        altura: 2.364,
        espessura: 0.09,
        sentido: -1,
      },
      inicioX: 1.8,
      inicioY: 2.364,
      inversaInicial: new THREE.Matrix4(),
      plano: new THREE.Plane(),
      larguraNova: 1.8,
      alturaNova: 2.364,
    };
    vi.spyOn(editor.consultasInteracao, 'intersectarPlanoTransformado').mockReturnValue(
      new THREE.Vector3(1.86, 2.364, 0),
    );
    const emitir = vi.spyOn(editor.alterarDimensoes, 'emit');
    editor.pointerMove({ clientX: 0, clientY: 0 } as PointerEvent);
    expect(editor.profundidadeLajeAtiva()).toBe(true);
    expect(editor.fluxoGestosParedesAdicionais.gestoParede.larguraNova).toBeCloseTo(1.86);
    editor.pointerUp({ button: 0, pointerId: 1 } as PointerEvent);
    expect(emitir).toHaveBeenCalledOnce();
    const dimensoes = emitir.mock.calls[0][0] as { largura: number; altura: number };
    expect(dimensoes.largura).toBeCloseTo(1.91);
    expect(dimensoes.altura).toBe(2.359);
    expect(editor.profundidadeLajeAtiva()).toBe(false);
  });

  it('encaixa a origem da parede dos fundos à borda da laje durante a criação', async () => {
    const fixture = criarComponente();
    const modelo = fixture.componentInstance.modelo();
    fixture.componentRef.setInput('modelo', {
      ...modelo,
      comprimentoParede: 4.468,
      espessuraMetros: 0.09,
      lajeConfigurada: true,
      profundidadeLajeMetros: 2,
    });
    fixture.componentInstance.modo3d.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const editor = fixture.debugElement.query(By.directive(EditorFachada3dComponent))
      .componentInstance as any;
    const gesto = {
      eixo: 'X',
      inicio: new THREE.Vector3(0.048, 0, -1.82),
      espessura: 0.09,
      limiteMin: -2.2,
      limiteMax: -0.045,
      sobreParedeOriginal: false,
      reservas: [],
      pilares: [],
    };
    expect(editor.fluxoInsercaoParede.limitarNaFace(-1.82, gesto)).toBeCloseTo(-1.82);
    expect(editor.encaixeAtivo()).toContain('borda da laje');
    expect(editor.fluxoInsercaoParede.limitarNaFace(-1.82, gesto, true)).toBeCloseTo(-1.91);
  });

  it('aplica os alinhamentos da parede principal apenas quando o arraste termina', async () => {
    const fixture = criarComponente();
    fixture.componentRef.setInput('paredesAdicionais', [
      {
        id: 1,
        eixo: 'X',
        inicioX: 4.35,
        fimX: 4.35,
        inicioZ: 0,
        fimZ: -2,
        baseY: 0,
        altura: 2.38,
        espessura: 0.09,
        sentido: -1,
      },
    ]);
    fixture.componentInstance.modo3d.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const editor = fixture.debugElement.query(By.directive(EditorFachada3dComponent))
      .componentInstance as any;
    const emitir = vi.spyOn(editor.alterarDimensoes, 'emit');
    const runtime = editor.runtime;
    const controles = runtime.controls;
    const renderizador = runtime.renderer;
    runtime.controls = { enabled: false } as any;
    runtime.renderer = { domElement: { hasPointerCapture: () => false } } as any;
    vi.spyOn(editor.consultasInteracao, 'intersectarPlano').mockReturnValue(
      new THREE.Vector3(0.1, 0.1, 0),
    );
    editor.fluxoGestoPrincipal.iniciar(
      { tipo: 'REDIMENSIONAR_PAREDE' },
      { x: 0, y: 0 },
      null,
      { comprimento: 4.468, altura: 2.364 },
      new THREE.Group(),
    );

    expect(emitir).not.toHaveBeenCalled();
    editor.pointerMove({ clientX: 10, clientY: 10 } as PointerEvent);
    editor.pointerUp({ button: 0, pointerId: 1 } as PointerEvent);
    expect(emitir).toHaveBeenCalledWith({
      alvo: 'PAREDE',
      indice: null,
      largura: 4.35,
      altura: 2.38,
    });
    runtime.controls = controles;
    runtime.renderer = renderizador;
  });

  it('permite corrigir explicitamente o topo da parede 3 da v18 sem alterar sua largura', async () => {
    const fixture = criarComponente();
    const modelo = fixture.componentInstance.modelo();
    fixture.componentRef.setInput('modelo', {
      ...modelo,
      alturaParede: 2.364,
      lajeConfigurada: true,
    });
    fixture.componentRef.setInput('paredesAdicionais', [
      {
        id: 3,
        eixo: 'Z',
        inicioX: 4.301,
        fimX: 0.03,
        inicioZ: -1.955,
        fimZ: -1.955,
        baseY: 0,
        altura: 2.339,
        espessura: 0.09,
        sentido: -1,
      },
    ]);
    fixture.componentRef.setInput('paredeAtivaId', 3);
    fixture.componentInstance.modo3d.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const editor = fixture.debugElement.query(By.directive(EditorFachada3dComponent))
      .componentInstance as any;
    const emitir = vi.spyOn(editor.alterarDimensoes, 'emit');
    const botao = [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('button'),
    ].find((item) => item.textContent?.includes('Alinhar topo à laje'));
    expect(botao).toBeDefined();
    expect(emitir).not.toHaveBeenCalled();

    botao!.click();

    expect(emitir).toHaveBeenCalledWith({
      alvo: 'PAREDE',
      indice: null,
      largura: 4.271,
      altura: 2.359,
    });

    fixture.componentRef.setInput('paredesAdicionais', [
      {
        id: 3,
        eixo: 'Z',
        inicioX: 4.301,
        fimX: 0.03,
        inicioZ: -1.955,
        fimZ: -1.955,
        baseY: 0,
        altura: 1.8,
        espessura: 0.09,
        sentido: -1,
      },
    ]);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Alinhar topo à laje');
  });

  it('permite ocultar a laje no editor 3D sem mudar os dados do modelo', async () => {
    const fixture = criarComponente();
    const modelo = fixture.componentInstance.modelo();
    fixture.componentRef.setInput('modelo', { ...modelo, lajeConfigurada: true });
    fixture.componentInstance.modo3d.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const editor = fixture.debugElement.query(By.directive(EditorFachada3dComponent))
      .componentInstance as any;
    editor.estadoCena.lajeMalha = new THREE.Mesh();
    const botao = fixture.nativeElement.querySelector(
      '[aria-label="Ocultar laje na vista 3D"]',
    ) as HTMLButtonElement;
    expect(botao).not.toBeNull();
    botao.click();
    fixture.detectChanges();
    expect(editor.lajeVisivel()).toBe(false);
    expect(editor.estadoCena.lajeMalha.visible).toBe(false);
    expect(fixture.componentInstance.modelo().lajeConfigurada).toBe(true);
    (
      fixture.nativeElement.querySelector(
        '[aria-label="Mostrar laje na vista 3D"]',
      ) as HTMLButtonElement
    ).click();
    expect(editor.estadoCena.lajeMalha.visible).toBe(true);
  });

  it('mantém o pilar secundário quando o da fachada cobre apenas parte dele', async () => {
    const fixture = criarComponente();
    const modelo = fixture.componentInstance.modelo();
    fixture.componentRef.setInput('modelo', {
      ...modelo,
      pilares: [{ indice: 1, estilo: { left: '47.5%', width: '5%' } }],
    });
    fixture.componentInstance.modo3d.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const editor = fixture.debugElement.query(By.directive(EditorFachada3dComponent))
      .componentInstance as any;
    const dados = {
      id: 2,
      eixo: 'X' as const,
      inicioX: 2,
      inicioZ: 0.07,
      fimX: 2,
      fimZ: 4.07,
      baseY: 0,
      altura: 2.8,
      espessura: 0.15,
      sentido: 1,
      valores: {
        codigoMaterial: 'BLOCO_CONCRETO',
        pilar: { incluir: true, menorDimensao: 20, unidadeMenorDimensao: 'cm' },
      },
      aberturas: [],
    };
    editor.estadoCena.prepararPilaresCompartilhados(editor.modelo(), [dados]);
    const malha = editor.estadoCena.criarMalhaParedeAdicional(dados, editor.modelo(), [dados], 1);
    const pilares = malha.children.filter(
      (filho: THREE.Object3D) => filho.userData['acao']?.tipo === 'PILAR',
    ) as THREE.Mesh[];
    expect(pilares).toHaveLength(2);
    expect((pilares[0].material as THREE.MeshBasicMaterial).color.getHex()).toBe(0x596970);
  });

  it('fecha o recorte da divisória no pilar intermediário da fachada em encontro T', async () => {
    const fixture = criarComponente();
    const modelo = fixture.componentInstance.modelo();
    fixture.componentRef.setInput('modelo', {
      ...modelo,
      comprimentoParede: 8,
      pilares: [{ indice: 1, estilo: { left: '48.4375%', width: '3.125%' } }],
    });
    fixture.componentInstance.modo3d.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const editor = fixture.debugElement.query(By.directive(EditorFachada3dComponent))
      .componentInstance as any;
    const divisoria = {
      id: 5,
      eixo: 'X' as const,
      inicioX: 4,
      inicioZ: 0,
      fimX: 4,
      fimZ: -6,
      baseY: 0,
      altura: 2.8,
      espessura: 0.09,
      sentido: -1 as const,
      valores: {
        codigoMaterial: 'BLOCO_CERAMICO',
        pilar: { incluir: true, menorDimensao: 25, unidadeMenorDimensao: 'cm' },
      },
      aberturas: [],
    };
    const fundos = {
      ...divisoria,
      id: 2,
      eixo: 'Z' as const,
      inicioX: 8,
      inicioZ: -6,
      fimX: 0,
      fimZ: -6,
      sentido: -1 as const,
    };
    editor.estadoCena.prepararPilaresCompartilhados(editor.modelo(), [fundos, divisoria]);
    const config = editor.estadoCena.configuracoesPilaresAdicionais.get(5);
    expect(config.compartilhados.has(0)).toBe(true);
    expect(config.compartilhados.has(1)).toBe(true);
    expect(config.faixas[0].inicio).toBeCloseTo(-0.125);
    expect(config.faixas[0].fim).toBeCloseTo(0.125);
    expect(config.faixas[1].inicio).toBeCloseTo(5.875);
    expect(config.faixas[1].fim).toBeCloseTo(6.125);
  });

  it('mantém a laje fechada sobre pilares que terminam na face inferior', async () => {
    const fixture = criarComponente();
    const modelo = fixture.componentInstance.modelo();
    fixture.componentRef.setInput('modelo', {
      ...modelo,
      alturaParede: 2.364,
      lajeConfigurada: true,
      espessuraLajeMetros: 0.1,
      pilares: [{ indice: 1, estilo: { left: '0%', width: '5%' } }],
    });
    fixture.componentInstance.modo3d.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const editor = fixture.debugElement.query(By.directive(EditorFachada3dComponent))
      .componentInstance as any;
    editor.estadoCena.prepararPilaresCompartilhados(editor.modelo(), []);
    expect(editor.estadoCena.secoesPilaresSobLaje(editor.modelo(), [], 2.359)).toHaveLength(0);
  });

  it('desenha todo o pilar compartilhado quando as paredes têm alturas diferentes', async () => {
    const fixture = criarComponente();
    const modelo = fixture.componentInstance.modelo();
    fixture.componentRef.setInput('modelo', {
      ...modelo,
      comprimentoParede: 4,
      alturaParede: 2.364,
      pilares: [{ indice: 1, estilo: { left: '0%', width: '5%' } }],
    });
    fixture.componentInstance.modo3d.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const editor = fixture.debugElement.query(By.directive(EditorFachada3dComponent))
      .componentInstance as any;
    editor.estadoCena.prepararPilaresCompartilhados(editor.modelo(), [
      {
        id: 1,
        eixo: 'X',
        inicioX: 0,
        inicioZ: 0,
        fimX: 0,
        fimZ: -2,
        baseY: 0,
        altura: 2.41,
        espessura: 0.09,
        sentido: -1,
        valores: { pilar: { incluir: true, menorDimensao: 20, unidadeMenorDimensao: 'cm' } },
        aberturas: [],
      },
    ]);
    expect(editor.estadoCena.encontrosPilares[0].altura).toBeCloseTo(2.41);
  });

  it('não oculta pilar quando outro cobre apenas parte de sua seção', async () => {
    expect(
      pilarCobreVisualmenteEditor(
        { x: 0, z: 0, larguraX: 0.2, larguraZ: 0.2, base: 0, topo: 2.3 },
        { x: 0.09, z: 0, larguraX: 0.2, larguraZ: 0.2, base: 0, topo: 2.4 },
      ),
    ).toBe(false);
  });

  it('arrasta a abertura secundária e envia sua nova posição ao formulário', async () => {
    const fixture = criarComponente();
    fixture.componentInstance.modo3d.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const editor = fixture.debugElement.query(By.directive(EditorFachada3dComponent))
      .componentInstance as any;
    const grupo = new THREE.Group();
    grupo.position.set(1.5, 0.8, 0.1);
    const dadosParede = {
      id: 1,
      eixo: 'Z',
      inicioX: 0,
      inicioZ: 0,
      fimX: 4,
      fimZ: 0,
      baseY: 0,
      altura: 2.8,
      espessura: 0.15,
      sentido: 1,
      valores: { codigoMaterial: 'BLOCO_CERAMICO' },
      aberturas: [
        {
          tipo: 'JANELA',
          largura: 1,
          unidadeLargura: 'm',
          altura: 1,
          unidadeAltura: 'm',
          centroHorizontal: 2,
          distanciaPiso: 0.8,
          unidadeDistanciaPiso: 'm',
        },
      ],
    };
    const parede = editor.estadoCena.criarMalhaParedeAdicional(
      dadosParede,
      editor.modelo(),
      editor.paredesAdicionais(),
      1,
    );
    editor.fluxoGestosParedesAdicionais.gestoAbertura = {
      parede,
      dadosParede,
      grupo,
      indice: 0,
      inicioX: 1,
      inicioY: 1,
      centro: 2,
      base: 0.8,
      largura: 1,
      altura: 1,
      comprimento: 4,
      alturaParede: 2.8,
      modo: 'MOVER',
      alteracao: null,
      dimensoes: null,
    };
    vi.spyOn(editor.consultasInteracao, 'intersectarPlanoParede').mockReturnValue(
      new THREE.Vector3(1.5, 1.2, 0),
    );
    const emit = vi.spyOn(editor.posicionarAbertura, 'emit');
    editor.pointerMove({ clientX: 0, clientY: 0 } as PointerEvent);
    expect(grupo.position.x).toBeCloseTo(2);
    expect(grupo.position.y).toBeCloseTo(1);
    editor.pointerUp({ button: 0, pointerId: 1 } as PointerEvent);
    expect(emit).toHaveBeenCalledWith({ indice: 0, centro: 2.5, base: 1 });
  });

  it('redimensiona a abertura secundária pelo puxador', async () => {
    const fixture = criarComponente();
    fixture.componentInstance.modo3d.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const editor = fixture.debugElement.query(By.directive(EditorFachada3dComponent))
      .componentInstance as any;
    const grupo = new THREE.Group();
    const dadosParede = {
      id: 1,
      eixo: 'Z',
      inicioX: 0,
      inicioZ: 0,
      fimX: 4,
      fimZ: 0,
      baseY: 0,
      altura: 2.8,
      espessura: 0.15,
      sentido: 1,
      valores: { codigoMaterial: 'BLOCO_CERAMICO' },
      aberturas: [
        {
          tipo: 'JANELA',
          largura: 1,
          unidadeLargura: 'm',
          altura: 1,
          unidadeAltura: 'm',
          centroHorizontal: 2,
          distanciaPiso: 0.8,
          unidadeDistanciaPiso: 'm',
        },
      ],
    };
    const parede = editor.estadoCena.criarMalhaParedeAdicional(
      dadosParede,
      editor.modelo(),
      editor.paredesAdicionais(),
      1,
    );
    editor.fluxoGestosParedesAdicionais.gestoAbertura = {
      parede,
      dadosParede,
      grupo,
      indice: 0,
      inicioX: 1,
      inicioY: 1,
      centro: 2,
      base: 0.8,
      largura: 1,
      altura: 1,
      comprimento: 4,
      alturaParede: 2.8,
      modo: 'REDIMENSIONAR',
      alteracao: null,
      dimensoes: null,
    };
    vi.spyOn(editor.consultasInteracao, 'intersectarPlanoParede').mockReturnValue(
      new THREE.Vector3(1.2, 1.3, 0),
    );
    const emit = vi.spyOn(editor.alterarDimensoes, 'emit');
    editor.pointerMove({ clientX: 0, clientY: 0 } as PointerEvent);
    expect(grupo.scale.x).toBeCloseTo(1.2);
    expect(grupo.scale.y).toBeCloseTo(1.3);
    editor.pointerUp({ button: 0, pointerId: 1 } as PointerEvent);
    expect(emit).toHaveBeenCalledTimes(1);
    const dimensoes = emit.mock.calls[0][0] as {
      alvo: string;
      indice: number;
      largura: number;
      altura: number;
    };
    expect(dimensoes).toMatchObject({ alvo: 'ABERTURA', indice: 0 });
    expect(dimensoes.largura).toBeCloseTo(1.2);
    expect(dimensoes.altura).toBeCloseTo(1.3);
  });

  it('encaminha abertura da parede adicional à aba correspondente', async () => {
    const fixture = criarComponente();
    const selecionar = vi.spyOn(fixture.componentInstance.selecionarParede, 'emit');
    const inserir = vi.spyOn(fixture.componentInstance.inserirAbertura, 'emit');
    const excluir = vi.spyOn(fixture.componentInstance.excluirAbertura, 'emit');
    const excluirAdicional = vi.spyOn(fixture.componentInstance.excluirAberturaAdicional, 'emit');
    fixture.componentInstance.modo3d.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    const editor = fixture.debugElement.query(By.directive(EditorFachada3dComponent))
      .componentInstance as any;
    editor.menuContexto.set({
      alvo: 'PAREDE_ADICIONAL',
      x: 20,
      y: 30,
      origemX: 20,
      origemY: 30,
      id: 3,
      centroHorizontal: 1.2,
      centroVertical: 1.4,
    });

    editor.inserirPeloMenu('JANELA');

    expect(selecionar).toHaveBeenCalledWith(3);
    expect(inserir).toHaveBeenCalledWith({
      tipo: 'JANELA',
      centroHorizontal: 1.2,
      centroVertical: 1.4,
    });
    editor.menuContexto.set({ alvo: 'ABERTURA_ADICIONAL', x: 20, y: 30, id: 3, indice: 1 });
    editor.excluirPeloMenu();
    expect(excluir).not.toHaveBeenCalled();
    expect(excluirAdicional).toHaveBeenCalledWith({ paredeId: 3, indice: 1 });
  });

  it('remove as listas de botões e mantém o teclado para a abertura selecionada no desenho', async () => {
    const fixture = criarComponente();
    const emitirPosicao = vi.spyOn(fixture.componentInstance.posicionarAbertura, 'emit');
    fixture.componentInstance.modo3d.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.lista-aberturas')).toBeNull();
    const editor = fixture.debugElement.query(By.directive(EditorFachada3dComponent))
      .componentInstance as any;
    editor.aberturaSelecionada.set(0);
    fixture.detectChanges();
    const palco = fixture.nativeElement.querySelector('.palco') as HTMLElement;
    palco.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    expect(emitirPosicao).toHaveBeenCalledWith({ indice: 0, centro: 2.01, base: 0 });

    palco.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(editor.aberturaSelecionada()).toBeNull();
  });

  it('deve emitir a intenção de mover uma abertura pelo teclado', () => {
    const fixture = criarComponente();
    const emitir = vi.spyOn(fixture.componentInstance.posicionarAbertura, 'emit');
    fixture.nativeElement
      .querySelector('.abertura-visual')
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
    expect(emitir).toHaveBeenCalledWith({ indice: 0, centro: 2.01, base: 0 });
  });

  it('deve manter o menu local e emitir uma inserção com a posição escolhida', () => {
    const fixture = criarComponente();
    const parede = fixture.nativeElement.querySelector('.parede-visual') as HTMLElement;
    vi.spyOn(parede, 'getBoundingClientRect').mockReturnValue({
      left: 10,
      top: 20,
      right: 410,
      bottom: 320,
      width: 400,
      height: 300,
      x: 10,
      y: 20,
      toJSON: () => ({}),
    });
    const emitir = vi.spyOn(fixture.componentInstance.inserirAbertura, 'emit');

    fixture.componentInstance.abrirMenuParede(
      new MouseEvent('contextmenu', { clientX: 210, clientY: 170 }),
      parede,
    );
    fixture.componentInstance.solicitarInsercao('JANELA');

    expect(emitir).toHaveBeenCalledWith({
      tipo: 'JANELA',
      centroHorizontal: 2,
      centroVertical: 1.5,
    });
    expect(fixture.componentInstance.menuContexto()).toBeNull();
  });

  it('emite movimento pelo arraste do ponteiro e encerra o estado ao soltar', () => {
    const fixture = criarComponente();
    const parede = fixture.nativeElement.querySelector('.parede-visual') as HTMLElement;
    const abertura = fixture.nativeElement.querySelector('.abertura-visual') as HTMLElement;
    Object.defineProperty(parede, 'clientWidth', { value: 400 });
    Object.defineProperty(parede, 'clientHeight', { value: 300 });
    vi.spyOn(parede, 'getBoundingClientRect').mockReturnValue({
      left: 10,
      top: 20,
      right: 410,
      bottom: 320,
      width: 400,
      height: 300,
      x: 10,
      y: 20,
      toJSON: () => ({}),
    });
    abertura.setPointerCapture = vi.fn();
    const emitir = vi.spyOn(fixture.componentInstance.posicionarAbertura, 'emit');

    abertura.dispatchEvent(
      Object.assign(
        new MouseEvent('pointerdown', { bubbles: true, button: 0, clientX: 110, clientY: 100 }),
        { pointerId: 7 },
      ),
    );
    abertura.dispatchEvent(
      new MouseEvent('pointermove', { bubbles: true, clientX: 260, clientY: 150 }),
    );
    abertura.dispatchEvent(new MouseEvent('pointerup', { bubbles: true }));

    expect(emitir).toHaveBeenCalledWith({ indice: 0, centro: 2.5, base: 0 });
    expect(fixture.componentInstance.arrastandoAbertura()).toBeNull();
  });

  it('emite alteração de dimensões a partir do arraste da alça', () => {
    const fixture = criarComponente();
    const parede = fixture.nativeElement.querySelector('.parede-visual') as HTMLElement;
    const alca = fixture.nativeElement.querySelector('.alca-abertura') as HTMLElement;
    Object.defineProperty(parede, 'clientWidth', { value: 400 });
    Object.defineProperty(parede, 'clientHeight', { value: 300 });
    alca.setPointerCapture = vi.fn();
    const emitir = vi.spyOn(fixture.componentInstance.alterarDimensoes, 'emit');

    alca.dispatchEvent(
      Object.assign(new MouseEvent('pointerdown', { bubbles: true, clientX: 100, clientY: 100 }), {
        pointerId: 8,
      }),
    );
    alca.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 140, clientY: 70 }));

    expect(emitir).toHaveBeenCalledTimes(1);
    const dimensoes = emitir.mock.calls[0][0];
    expect(dimensoes).toMatchObject({ alvo: 'ABERTURA', indice: 0 });
    expect(dimensoes.largura).toBeCloseTo(1.2);
    expect(dimensoes.altura).toBeCloseTo(2.4);
  });
});
