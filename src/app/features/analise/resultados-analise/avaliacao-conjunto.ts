import type { EstadoAvaliacao } from '../../../core/api/analise-geometrica.models';
import type { CenaAnalise } from '../../exploracao/modelo-cena/modelo-cena';
import type { AnaliseParedeConjunto } from '../modelos-analise';
import { detectarConflitosPilaresAberturasConjunto } from './conflitos-pilares-aberturas-conjunto';
import { detectarConflitosVigasSuperioresAberturas } from './conflitos-vigas-superiores-aberturas';

export interface SecaoAvaliacaoConjunto {
  id: number | null;
  rotulo: string;
  vedacao: boolean;
  estado: EstadoAvaliacao;
  impedimentos: { texto: string; elementoId: string }[];
  ressalvas: string[];
  criteriosAtendidos: string[];
}

export function eFalhaDeCriterioResistente(texto: string): boolean {
  return /solicitação .+ > limite resistente /i.test(texto);
}

export function somenteFalhasResistentes(impedimentos: string[]): boolean {
  return impedimentos.length > 0 && impedimentos.every(eFalhaDeCriterioResistente);
}

export function avaliarConjunto(analises: AnaliseParedeConjunto[], cena: CenaAnalise | null) {
  const possuiLajeCompartilhada = !!cena?.elementos.some(
    (elemento) => elemento.id === 'laje-compartilhada',
  );
  const secoes: SecaoAvaliacaoConjunto[] = analises.map((analise) => {
    const avaliacao = analise.resultado.avaliacaoConfiguracao;
    const vedacao = analise.funcao === 'VEDACAO';
    const prefixo = analise.id === null ? 'principal:' : `${analise.id}:`;
    const elementos = cena?.elementos.filter((elemento) => elemento.id.startsWith(prefixo)) ?? [];
    const primeiro = elementos.find((elemento) => elemento.tipo === 'PAREDE')?.id ?? '';
    const impedimentosApi = avaliacao?.impedimentos ?? [];
    const impedimentos = impedimentosApi
      .filter(
        (texto) => !(possuiLajeCompartilhada && /^Laje do painel \d+ não atende:/i.test(texto)),
      )
      .map((texto) => {
        const referenciaVigaPainel = texto.match(/\bViga do painel\s+(\d+)\b/i);
        const referencia = texto.match(
          /\b(Porta|Janela|Verga|Contraverga|Viga|Pilar|Frechal|Baldrame|Barrote|Esteio)\s+(\d+)\b/i,
        );
        const id = referenciaVigaPainel
          ? `${prefixo}viga-${referenciaVigaPainel[1]}`
          : referencia
            ? `${prefixo}${referencia[1].toLowerCase()}-${referencia[2]}`
            : '';
        return {
          texto,
          elementoId: id && elementos.some((elemento) => elemento.id === id) ? id : primeiro,
        };
      });
    const lajeCompartilhada = cena?.elementos.find(
      (elemento) => elemento.id === 'laje-compartilhada',
    );
    const lajeCompartilhadaAprovada =
      lajeCompartilhada?.resultados.some(
        (resultado) =>
          resultado.rotulo === 'Limite resistente' && resultado.estadoVerificacao === 'ATENDIDO',
      ) ?? false;
    const impedimentosLajePainel =
      impedimentosApi.length > 0 &&
      impedimentosApi.every((texto) => /^Laje do painel \d+ não atende:/i.test(texto));
    for (const elemento of elementos) {
      if (possuiLajeCompartilhada && elemento.tipo === 'LAJE') continue;
      if (impedimentos.some((impedimento) => impedimento.elementoId === elemento.id)) continue;
      const limite = elemento.resultados.find(
        (resultado) =>
          resultado.rotulo?.includes('Limite resistente') &&
          resultado.estadoVerificacao === 'NAO_ATENDIDO',
      );
      if (!limite) continue;
      const carga = elemento.resultados.find((resultado) =>
        resultado.rotulo?.includes('Carga solicitante'),
      );
      const texto = `${elemento.rotulo}: solicitação ${carga?.valor ?? 'acima do limite'} > limite resistente ${limite.valor}.`;
      if (
        !impedimentos.some(
          (impedimento) =>
            impedimento.texto.includes(limite.valor) &&
            impedimento.texto.includes(carga?.valor ?? ''),
        )
      )
        impedimentos.push({ texto, elementoId: elemento.id });
    }
    const removeuFalhaDuplicadaLaje = impedimentos.length !== impedimentosApi.length;
    const ressalvas = [
      ...(avaliacao?.ressalvas ?? []).filter(
        (texto) =>
          !(vedacao && texto === 'A análise não inclui vigas e pilares pré-dimensionados.'),
      ),
      ...(analise.avisos ?? []),
    ];
    return {
      id: analise.id,
      rotulo: analise.rotulo,
      vedacao,
      estado: impedimentos.length
        ? ('CONFIGURACAO_INADEQUADA' as const)
        : (analise.avisos?.length ?? 0) > 0
          ? ('CONFIGURACAO_COM_RESSALVAS' as const)
          : removeuFalhaDuplicadaLaje && !lajeCompartilhadaAprovada
            ? ('CONFIGURACAO_COM_RESSALVAS' as const)
            : removeuFalhaDuplicadaLaje &&
                lajeCompartilhadaAprovada &&
                impedimentosLajePainel &&
                !ressalvas.length
              ? ('CONFIGURACAO_COERENTE' as const)
              : vedacao && !ressalvas.length
                ? ('CONFIGURACAO_COERENTE' as const)
                : (avaliacao?.estado ?? 'CONFIGURACAO_COM_RESSALVAS'),
      impedimentos,
      ressalvas,
      criteriosAtendidos: avaliacao?.criteriosAtendidos ?? [],
    };
  });
  for (const conflito of detectarConflitosPilaresAberturasConjunto(cena)) {
    const secao = secoes.find(
      (item) => (item.id === null ? 'principal' : String(item.id)) === conflito.paredeId,
    );
    if (!secao) continue;
    secao.impedimentos.push({ texto: conflito.texto, elementoId: conflito.aberturaId });
    secao.estado = 'CONFIGURACAO_INADEQUADA';
  }
  for (const conflito of detectarConflitosVigasSuperioresAberturas(cena)) {
    const secao = secoes.find(
      (item) => (item.id === null ? 'principal' : String(item.id)) === conflito.paredeId,
    );
    if (!secao) continue;
    secao.impedimentos.push({ texto: conflito.texto, elementoId: conflito.aberturaId });
    secao.estado = 'CONFIGURACAO_INADEQUADA';
  }
  const laje = cena?.elementos.find((elemento) => elemento.id === 'laje-compartilhada');
  for (const elemento of cena?.elementos.filter(
    (item) =>
      item.id.startsWith('viga-topo-') &&
      item.resultados.some(
        (resultado) =>
          resultado.rotulo === 'Limite resistente' && resultado.valor.includes('atualizar API'),
      ),
  ) ?? []) {
    const secao =
      secoes.find(
        (item) => (item.id === null ? 'principal' : String(item.id)) === elemento.paredeConjuntoId,
      ) ?? secoes[0];
    if (!secao) continue;
    const texto =
      'A API em execução usa o cálculo anterior das vigas superiores. Reinicie a API e refaça a análise; o limite resistente desta viga ainda não foi verificado.';
    if (!secao.ressalvas.includes(texto)) secao.ressalvas.push(texto);
    if (secao.estado === 'CONFIGURACAO_COERENTE') secao.estado = 'CONFIGURACAO_COM_RESSALVAS';
  }
  const limiteLaje = laje?.resultados.find(
    (resultado) =>
      resultado.rotulo === 'Limite resistente' && resultado.estadoVerificacao === 'NAO_ATENDIDO',
  );
  if (limiteLaje && secoes.length) {
    const cargaLaje = laje?.resultados.find(
      (resultado) => resultado.rotulo === 'Carga solicitante',
    );
    secoes[0].impedimentos.push({
      texto: `${laje!.rotulo}: solicitação ${cargaLaje?.valor ?? 'acima do limite'} > limite resistente ${limiteLaje.valor}.`,
      elementoId: laje!.id,
    });
    secoes[0].estado = 'CONFIGURACAO_INADEQUADA';
  }
  const prefixosLocais = analises.map((analise) =>
    analise.id === null ? 'principal:' : `${analise.id}:`,
  );
  for (const elemento of cena?.elementos.filter(
    (item) =>
      item.id !== 'laje-compartilhada' &&
      !prefixosLocais.some((prefixo) => item.id.startsWith(prefixo)),
  ) ?? []) {
    const limite = elemento.resultados.find(
      (resultado) =>
        resultado.rotulo === 'Limite resistente' && resultado.estadoVerificacao === 'NAO_ATENDIDO',
    );
    if (!limite || !secoes.length) continue;
    const carga = elemento.resultados.find(
      (resultado) =>
        resultado.rotulo === 'Carga solicitante' ||
        resultado.rotulo === 'Carga solicitante equivalente',
    );
    const secao =
      secoes.find(
        (item) => (item.id === null ? 'principal' : String(item.id)) === elemento.paredeConjuntoId,
      ) ?? secoes[0];
    secao.impedimentos.push({
      texto: `${elemento.rotulo}: solicitação ${carga?.valor ?? 'acima do limite'} > limite resistente ${limite.valor}.`,
      elementoId: elemento.id,
    });
    secao.estado = 'CONFIGURACAO_INADEQUADA';
  }
  const desalinhamento = laje?.resultados.find(
    (resultado) => resultado.rotulo === 'Desalinhamento dos encontros',
  );
  if (secoes.length && desalinhamento) {
    secoes[0].ressalvas = [
      ...secoes[0].ressalvas,
      `Há um desencontro de até ${desalinhamento.valor} entre paredes. A análise usou o contorno aproximado; ajuste os encaixes antes de considerar esses apoios conectados.`,
    ];
    if (secoes[0].estado === 'CONFIGURACAO_COERENTE')
      secoes[0].estado = 'CONFIGURACAO_COM_RESSALVAS';
  }
  const estado: EstadoAvaliacao = secoes.some((secao) => secao.estado === 'CONFIGURACAO_INADEQUADA')
    ? 'CONFIGURACAO_INADEQUADA'
    : secoes.some((secao) => secao.estado === 'CONFIGURACAO_COM_RESSALVAS')
      ? 'CONFIGURACAO_COM_RESSALVAS'
      : 'CONFIGURACAO_COERENTE';
  return { estado, secoes };
}
