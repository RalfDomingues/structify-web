import { ConstrutorVinculosCena } from './construtor-vinculos-cena';

describe('ConstrutorVinculosCena', () => {
  it('preserva a ordem e os sentidos dos vínculos construídos', () => {
    const construtor = new ConstrutorVinculosCena();
    construtor.adicionar('parede', 'viga-1', 'transfere peso');
    construtor.adicionar('viga-1', 'pilar-1', 'transfere reação');
    expect(construtor.listar()).toEqual([
      { origemId: 'parede', destinoId: 'viga-1', rotulo: 'transfere peso' },
      { origemId: 'viga-1', destinoId: 'pilar-1', rotulo: 'transfere reação' },
    ]);
  });

  it('não expõe a coleção interna para mutação externa', () => {
    const construtor = new ConstrutorVinculosCena();
    construtor.adicionar('a', 'b', 'liga');
    construtor.listar().length = 0;
    expect(construtor.listar()).toHaveLength(1);
  });
});
