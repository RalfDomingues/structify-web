import {
  aberturaDentroDaParede,
  aberturasEntramEmConflito,
  reservarElementosLocais,
  reservaConflitaComFaixas,
  type ContextoGeometriaAberturas,
  type RetanguloAbertura,
} from './geometria-aberturas';

export function mensagemConflitoAberturas(
  aberturas: RetanguloAbertura[],
  contexto: ContextoGeometriaAberturas,
  lajeConfigurada: boolean,
): string {
  for (const abertura of aberturas) {
    if (abertura.largura <= 0 || abertura.altura <= 0) continue;
    if (reservaConflitaComFaixas(abertura, contexto)) {
      return `Abertura ${abertura.indice + 1} deve preservar 5 cm entre sua zona técnica e a seção física do pilar.`;
    }
    if (!aberturaDentroDaParede(abertura, contexto)) {
      const reserva = reservarElementosLocais(abertura, contexto.alvenaria);
      if (lajeConfigurada && reserva.topo > contexto.alturaUtil + 0.000001) {
        return `Abertura ${abertura.indice + 1} e sua zona técnica atravessam a faixa ocupada pela laje.`;
      }
      return `Abertura ${abertura.indice + 1} ultrapassa os limites da parede com a zona técnica aplicável.`;
    }
  }

  for (let indice = 0; indice < aberturas.length; indice++) {
    for (let outroIndice = indice + 1; outroIndice < aberturas.length; outroIndice++) {
      if (
        aberturasEntramEmConflito(aberturas[indice], aberturas[outroIndice], contexto.alvenaria)
      ) {
        return `Conflito de espaço: as aberturas ${indice + 1} e ${outroIndice + 1} devem preservar também as zonas de verga e contraverga.`;
      }
    }
  }

  return '';
}
