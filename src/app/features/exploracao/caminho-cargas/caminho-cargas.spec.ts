import { TestBed } from '@angular/core/testing';
import { CenaAnalise } from '../modelo-cena/modelo-cena';
import { CaminhoCargasComponent } from './caminho-cargas';

describe('CaminhoCargasComponent', () => {
  it('deve trocar o painel de rastreabilidade ao selecionar um elemento', async () => {
    const fixture = TestBed.createComponent(CaminhoCargasComponent);
    fixture.componentRef.setInput('cena', criarCena());
    fixture.detectChanges();

    const botoes = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.elemento');
    botoes[1].click();
    fixture.detectChanges();

    const painel = (fixture.nativeElement as HTMLElement).querySelector('.painel-rastreabilidade');
    expect(botoes[1].getAttribute('aria-pressed')).toBe('true');
    expect(painel?.textContent).toContain('Viga biapoiada');
    expect(painel?.textContent).toContain('Momento máximo');
    expect(painel?.textContent).toContain('Melo (2013)');
    expect(painel?.textContent).toContain('Hipótese');
    expect(painel?.textContent).toContain('Viga biapoiada');
    expect(painel?.textContent).toContain('Identificação');
    expect(painel?.textContent).toContain('Regra ou memória');
    expect(painel?.querySelector('.resultado-principal')).toBeTruthy();
    expect(painel?.textContent).toContain('Não verificado quanto à capacidade resistente');
    expect([...painel!.querySelectorAll('.grupo-resultados summary.titulo-grupo-resultados')].map((titulo) => titulo.textContent)).toEqual([
      'Geometria', 'Quantitativos', 'Cargas e efeitos na peça — abrir detalhes',
    ]);
    expect(painel?.textContent).not.toContain('Sem informação aplicável neste nível');
  });

  it('deve explicar quando um resultado não possui referência externa específica', () => {
    const fixture = TestBed.createComponent(CaminhoCargasComponent);
    const cena = criarCena();
    cena.elementos[0].resultados = [{ ...cena.elementos[1].resultados[0], rastreabilidade: {
      ...cena.elementos[1].resultados[0].rastreabilidade, fonte: 'Transferência simplificada para as vigas.',
    } }];
    fixture.componentRef.setInput('cena', cena);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('Transferência simplificada para as vigas');
    expect((fixture.nativeElement as HTMLElement).querySelector('.painel-rastreabilidade')?.textContent)
      .toContain('Sem referência externa específica para este resultado geométrico');
  });
});

function criarCena(): CenaAnalise {
  const rastreabilidade = { entrada: 'Vão de 4 m.', regra: 'M = qL²/8.', fonte: 'Melo (2013).', hipotese: 'Viga biapoiada.', limitacao: 'Não verifica resistência.' };
  return {
    elementos: [
      { id: 'parede', tipo: 'PAREDE', rotulo: 'Parede', posicao: { x: 10, y: 10, largura: 80, altura: 50 }, resultados: [] },
      { id: 'viga', tipo: 'VIGA', rotulo: 'Viga biapoiada', posicao: { x: 10, y: 70, largura: 80, altura: 8 },
        resultados: [
          { rotulo: 'Momento máximo', valor: '10 kN·m', natureza: 'SOLICITACAO', grupo: 'ACOES_SOLICITACOES', estadoVerificacao: 'NAO_VERIFICADO', ordem: 1, destaque: 'PRINCIPAL', rastreabilidade },
          { rotulo: 'Volume de concreto', valor: '1 m³', natureza: 'QUANTITATIVO', grupo: 'QUANTITATIVOS', estadoVerificacao: 'NAO_SE_APLICA', ordem: 1, destaque: 'COMPLEMENTAR', rastreabilidade },
          { rotulo: 'Área da seção', valor: '0,2 m²', natureza: 'GEOMETRIA', grupo: 'GEOMETRIA', estadoVerificacao: 'NAO_SE_APLICA', ordem: 1, destaque: 'COMPLEMENTAR', rastreabilidade },
        ] },
    ],
    vinculos: [{ origemId: 'parede', destinoId: 'viga', rotulo: 'transfere peso' }],
    parcelasCarga: [], elementoInicialSelecionadoId: 'parede',
  };
}
