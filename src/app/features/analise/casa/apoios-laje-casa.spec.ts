import { criarParedesCasaDemonstracao } from '../formulario-analise/cenarios-formulario';
import { detectarMalhaApoiosLaje } from './apoios-laje-casa';

describe('apoios físicos da casa demonstrativa', () => {
  it('reconhece quatro panos e conserva a área tributária sem atribuir carga à divisória', () => {
    const paredes = criarParedesCasaDemonstracao('BLOCO_CERAMICO');
    const malha = detectarMalhaApoiosLaje(8, 6, paredes, false, .14);
    expect(malha).not.toBeNull();
    expect(malha?.panos.map(pano => [pano.largura, pano.profundidade, pano.area]))
      .toEqual([[4, 3, 12], [4, 3, 12], [4, 3, 12], [4, 3, 12]]);
    expect(malha?.vaoMaximo).toBe(3);
    expect(malha?.tipo).toBe('GRADE_INTERNA');
    expect(Object.fromEntries(malha!.areasPorParede)).toEqual({
      null: 7.5, 1: 4.5, 2: 7.5, 3: 4.5, 4: 15, 5: 9,
    });
    expect([...malha!.areasPorParede.values()].reduce((soma, area) => soma + area, 0)).toBe(48);
    expect(malha?.areasPorParede.has(6)).toBe(false);
    const malhaMadeira = detectarMalhaApoiosLaje(8, 6, paredes, true, .14);
    expect(malhaMadeira?.panos.map(pano => pano.eixoBarrotes)).toEqual(['Z', 'Z', 'Z', 'Z']);
    expect([...malhaMadeira!.areasPorParedeMadeira.values()].reduce((soma, area) => soma + area, 0))
      .toBe(48);
    expect(malhaMadeira?.areasPorParedeMadeira.get(4)).toBeGreaterThan(0);
    expect(Object.fromEntries(malha!.apoiosIntermediariosPorParede)).toEqual({
      null: [4], 1: [3], 2: [4], 3: [3], 4: [2, 4, 6], 5: [3],
    });
  });

  it('aceita estúdio sem divisórias estruturais, mas recusa uma malha interna incompleta', () => {
    const paredes = criarParedesCasaDemonstracao('BLOCO_CERAMICO');
    const estudio = detectarMalhaApoiosLaje(8, 6, paredes.filter(parede => parede.id <= 3), false, .14);
    expect(estudio?.tipo).toBe('PERIMETRO');
    expect(estudio?.panos.map(pano => pano.area)).toEqual([48]);
    expect([...estudio!.areasPorParede.values()].reduce((soma, area) => soma + area, 0)).toBe(48);
    expect(detectarMalhaApoiosLaje(8, 6, paredes.filter(parede => parede.id !== 5), false, .14))
      .toBeNull();
    expect(detectarMalhaApoiosLaje(8, 6, paredes.map(parede => parede.id === 4
      ? { ...parede, fimX: 7.5 } : parede), false, .14)).toBeNull();
  });

  it('reconhece o contorno quase alinhado do arquivo teste-1-v18.json', () => {
    const [direita, fundos, esquerda] = criarParedesCasaDemonstracao('BLOCO_CERAMICO');
    const paredes = [
      { ...direita, inicioX: 4.346290230076702, fimX: 4.346290230076702,
        inicioZ: -0.045, fimZ: -1.993 },
      { ...fundos, inicioX: 4.301290228288563, fimX: 0.030290228288563092,
        inicioZ: -1.954719136145438, fimZ: -1.954719136145438 },
      { ...esquerda, inicioX: 0.04811375734356574, fimX: 0.04811375734356574,
        inicioZ: -0.045, fimZ: -2.129 },
    ];
    const malha = detectarMalhaApoiosLaje(4.468, 2, paredes, false, .09);
    expect(malha?.tipo).toBe('PERIMETRO');
    expect(malha?.maiorDesvioEncontro).toBeCloseTo(0);
    expect(malha?.areasPorParede.get(null)).toBeCloseTo(3.468);
    expect([...malha!.areasPorParede.values()].reduce((soma, area) => soma + area, 0))
      .toBeCloseTo(8.936);
    const comFresta = detectarMalhaApoiosLaje(4.468, 2, paredes.map(parede => parede.id === direita.id
      ? { ...parede, inicioX: 4.446290230076702, fimX: 4.446290230076702 }
      : parede), false, .09);
    expect(comFresta?.maiorDesvioEncontro).toBeCloseTo(.10);
  });
});
