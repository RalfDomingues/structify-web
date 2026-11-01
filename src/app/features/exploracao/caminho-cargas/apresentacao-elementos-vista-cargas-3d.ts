import type { CenaAnalise, ElementoCena } from '../modelo-cena/modelo-cena';
import { geometriaEspacialValida } from '../modelo-cena/validar-geometria-espacial-cena';

export function elementosEspaciaisVistaCargas(cena: CenaAnalise): ElementoCena[] {
  return cena.elementos
    .filter(
      (elemento) =>
        !!elemento.geometriaEspacial && geometriaEspacialValida(elemento.geometriaEspacial),
    )
    .sort((a, b) =>
      a.rotulo.localeCompare(b.rotulo, 'pt-BR', { numeric: true, sensitivity: 'base' }),
    );
}

export function vistaCargasTemLaje(cena: CenaAnalise): boolean {
  return cena.elementos.some((elemento) => elemento.tipo === 'LAJE');
}
