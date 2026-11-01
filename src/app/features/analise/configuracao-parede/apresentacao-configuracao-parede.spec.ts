import {
  calcularAvisoEspessuraMaterial,
  obterEspessuraAlvenariaAdotada,
} from './apresentacao-configuracao-parede';
import type { MaterialDisponivel } from '../../../core/api/analise-geometrica.models';

describe('espessura SINAPI adotada', () => {
  const materiais: MaterialDisponivel[] = [
    {
      codigo: 'BLOCO_CERAMICO',
      nome: 'Bloco cerâmico',
      sistemaConstrutivo: 'ALVENARIA',
      unidadeEstimativa: 'un',
      percentualPerda: 0,
      espessuraNominalMetros: 0.09,
      espessurasReferenciaMetros: [0.09, 0.115, 0.14],
    },
  ];

  it('usa 14 cm para 13 cm e avisa que a dimensão adotada é a mesma da análise e do modelo', () => {
    expect(obterEspessuraAlvenariaAdotada(materiais, 'BLOCO_CERAMICO', 0.13)).toBe(0.14);
    expect(calcularAvisoEspessuraMaterial(materiais, 'BLOCO_CERAMICO', 13, 'cm')).toContain(
      'A análise e o modelo adotam 14,00 cm',
    );
    expect(calcularAvisoEspessuraMaterial(materiais, 'BLOCO_CERAMICO', 13, 'cm')).toContain(
      'a composição SINAPI aplicada é uma aproximação',
    );
  });

  it('limita valores abaixo/acima da faixa às referências SINAPI extremas', () => {
    expect(obterEspessuraAlvenariaAdotada(materiais, 'BLOCO_CERAMICO', 0.04)).toBe(0.09);
    expect(obterEspessuraAlvenariaAdotada(materiais, 'BLOCO_CERAMICO', 0.4)).toBe(0.14);
  });

  it('desempata pela referência superior e não normaliza madeira', () => {
    expect(obterEspessuraAlvenariaAdotada(materiais, 'BLOCO_CERAMICO', 0.1025)).toBe(0.115);
    expect(
      obterEspessuraAlvenariaAdotada(
        [
          {
            ...materiais[0],
            codigo: 'TABUA_E_MATA_JUNTA',
            sistemaConstrutivo: 'TABUA_E_MATA_JUNTA',
          },
        ],
        'TABUA_E_MATA_JUNTA',
        0.13,
      ),
    ).toBeNull();
  });
});
