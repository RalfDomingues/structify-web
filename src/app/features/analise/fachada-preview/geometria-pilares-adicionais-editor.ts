import type { ParedeAdicionalProjeto } from '../../../core/api/perfis-locais.service';
import {
  pilarNoPlano,
  type PilarNoPlano,
} from '../../exploracao/modelo-cena/pilares-compartilhados';
import type { ModeloFachadaPreview } from './projetar-fachada';

export function posicaoPilarAdicionalEditor(
  parede: ParedeAdicionalProjeto,
  faixa: { inicio: number; fim: number },
): PilarNoPlano {
  const sentido = Math.sign(
    parede.eixo === 'X' ? parede.fimZ - parede.inicioZ : parede.fimX - parede.inicioX,
  );
  return pilarNoPlano(
    {
      x: faixa.inicio,
      y: parede.baseY,
      z: -parede.espessura / 2,
      comprimento: faixa.fim - faixa.inicio,
      altura: parede.altura,
      profundidade: parede.espessura,
      esquematica: false,
    },
    {
      x: parede.inicioX,
      z: parede.inicioZ,
      rotacaoY: parede.eixo === 'X' ? (-sentido * Math.PI) / 2 : sentido < 0 ? Math.PI : 0,
    },
  );
}

export function pilarCobreVisualmenteEditor(
  existente: PilarNoPlano,
  candidato: PilarNoPlano,
): boolean {
  const tolerancia = 0.001;
  return (
    existente.x - existente.larguraX / 2 <= candidato.x - candidato.larguraX / 2 + tolerancia &&
    existente.x + existente.larguraX / 2 >= candidato.x + candidato.larguraX / 2 - tolerancia &&
    existente.z - existente.larguraZ / 2 <= candidato.z - candidato.larguraZ / 2 + tolerancia &&
    existente.z + existente.larguraZ / 2 >= candidato.z + candidato.larguraZ / 2 - tolerancia &&
    existente.base <= candidato.base + tolerancia &&
    existente.topo >= candidato.topo - tolerancia
  );
}

export function lajeParaEncaixeEditor(
  modelo: ModeloFachadaPreview,
  nivelInferior: number,
): { inicioX: number; fimX: number; inicioZ: number; fimZ: number; nivelInferior: number } | null {
  if (!modelo.lajeConfigurada) return null;
  const espessura = Math.max(0.08, modelo.espessuraMetros);
  const profundidade = Math.max(0.1, modelo.profundidadeLajeMetros);
  return {
    inicioX: -espessura / 2,
    fimX: modelo.comprimentoParede + espessura / 2,
    inicioZ: espessura / 2 - profundidade,
    fimZ: espessura / 2,
    nivelInferior,
  };
}
