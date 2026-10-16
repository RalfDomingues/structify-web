import type { EstadoAvaliacao } from '../../../core/api/analise-geometrica.models';
import type { CenaAnalise } from '../../exploracao/modelo-cena/modelo-cena';
import type { AnaliseParedeConjunto } from '../formulario-analise/analise-conjunto';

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
  const possuiLajeCompartilhada = !!cena?.elementos.some(elemento => elemento.id === 'laje-compartilhada');
  const secoes: SecaoAvaliacaoConjunto[] = analises.map(analise => {
    const avaliacao = analise.resultado.avaliacaoConfiguracao;
    const vedacao = analise.funcao === 'VEDACAO';
    const prefixo = analise.id === null ? 'principal:' : `${analise.id}:`;
    const elementos = cena?.elementos.filter(elemento => elemento.id.startsWith(prefixo)) ?? [];
    const primeiro = elementos.find(elemento => elemento.tipo === 'PAREDE')?.id ?? '';
    const impedimentosApi = avaliacao?.impedimentos ?? [];
    const impedimentos = impedimentosApi.filter(texto =>
      !(possuiLajeCompartilhada && /^Laje do painel \d+ não atende:/i.test(texto))).map(texto => {
      const referenciaVigaPainel = texto.match(/\bViga do painel\s+(\d+)\b/i);
      const referencia = texto.match(/\b(Porta|Janela|Verga|Contraverga|Viga|Pilar)\s+(\d+)\b/i);
      const id = referenciaVigaPainel ? `${prefixo}viga-${referenciaVigaPainel[1]}`
        : referencia ? `${prefixo}${referencia[1].toLowerCase()}-${referencia[2]}` : '';
      return { texto, elementoId: id && elementos.some(elemento => elemento.id === id) ? id : primeiro };
    });
    for (const elemento of elementos) {
      if (possuiLajeCompartilhada && elemento.tipo === 'LAJE') continue;
      if (impedimentos.some(impedimento => impedimento.elementoId === elemento.id)) continue;
      const limite = elemento.resultados.find(resultado =>
        resultado.rotulo.includes('Limite resistente') && resultado.estadoVerificacao === 'NAO_ATENDIDO');
      if (!limite) continue;
      const carga = elemento.resultados.find(resultado =>
        resultado.rotulo.includes('Carga solicitante'));
      const texto = `${elemento.rotulo}: solicitação ${carga?.valor ?? 'acima do limite'} > limite resistente ${limite.valor}.`;
      if (!impedimentos.some(impedimento => impedimento.texto.includes(limite.valor)
        && impedimento.texto.includes(carga?.valor ?? ''))) impedimentos.push({ texto, elementoId: elemento.id });
    }
    const removeuFalhaDuplicadaLaje = impedimentos.length !== impedimentosApi.length;
    const ressalvas = (avaliacao?.ressalvas ?? []).filter(texto => !(vedacao
      && texto === 'A análise não inclui vigas e pilares pré-dimensionados.'));
    return { id: analise.id, rotulo: analise.rotulo, vedacao,
      estado: impedimentos.length ? 'CONFIGURACAO_INADEQUADA' as const
        : removeuFalhaDuplicadaLaje ? 'CONFIGURACAO_COM_RESSALVAS' as const
          : vedacao && !ressalvas.length ? 'CONFIGURACAO_COERENTE' as const
            : avaliacao?.estado ?? 'CONFIGURACAO_COM_RESSALVAS',
      impedimentos, ressalvas,
      criteriosAtendidos: avaliacao?.criteriosAtendidos ?? [] };
  });
  const laje = cena?.elementos.find(elemento => elemento.id === 'laje-compartilhada');
  const limiteLaje = laje?.resultados.find(resultado => resultado.rotulo === 'Limite resistente'
    && resultado.estadoVerificacao === 'NAO_ATENDIDO');
  if (limiteLaje && secoes.length) {
    const cargaLaje = laje?.resultados.find(resultado => resultado.rotulo === 'Carga solicitante');
    secoes[0].impedimentos.push({ texto: `${laje!.rotulo}: solicitação ${cargaLaje?.valor ?? 'acima do limite'} > limite resistente ${limiteLaje.valor}.`,
      elementoId: laje!.id });
    secoes[0].estado = 'CONFIGURACAO_INADEQUADA';
  }
  const desalinhamento = laje?.resultados.find(resultado => resultado.rotulo === 'Desalinhamento dos encontros');
  if (secoes.length && desalinhamento) {
    secoes[0].ressalvas = [...secoes[0].ressalvas,
      `Há um desencontro de até ${desalinhamento.valor} entre paredes. A análise usou o contorno aproximado; ajuste os encaixes antes de considerar esses apoios conectados.`];
    if (secoes[0].estado === 'CONFIGURACAO_COERENTE')
      secoes[0].estado = 'CONFIGURACAO_COM_RESSALVAS';
  }
  if (secoes.length && cena?.elementos.some(elemento => elemento.id.startsWith('viga-topo-'))) {
    secoes[0].ressalvas = [...secoes[0].ressalvas,
      'As vigas superiores, seus apoios verticais e ligações ainda não possuem verificação resistente no conjunto.'];
    if (secoes[0].estado === 'CONFIGURACAO_COERENTE')
      secoes[0].estado = 'CONFIGURACAO_COM_RESSALVAS';
  }
  const alertaSobreposicaoLaje = laje?.resultados.find(resultado =>
    resultado.rotulo === 'Sobreposição de representação da carga da laje');
  if (secoes.length && alertaSobreposicaoLaje) {
    secoes[0].ressalvas = [...secoes[0].ressalvas,
      `${alertaSobreposicaoLaje.rotulo}: ${alertaSobreposicaoLaje.valor} Não some esses resultados antes de reconciliar as vigas.`];
    if (secoes[0].estado === 'CONFIGURACAO_COERENTE')
      secoes[0].estado = 'CONFIGURACAO_COM_RESSALVAS';
  }
  if (secoes.length && possuiLajeCompartilhada
    && !cena?.elementos.some(elemento => elemento.id.startsWith('viga-topo-'))) {
    secoes[0].ressalvas = [...secoes[0].ressalvas,
      'No piso superior de madeira, barrotes, frechais, ligações e apoios internos da casa ainda não foram verificados como conjunto.'];
    if (secoes[0].estado === 'CONFIGURACAO_COERENTE')
      secoes[0].estado = 'CONFIGURACAO_COM_RESSALVAS';
  }
  const estado: EstadoAvaliacao = secoes.some(secao => secao.estado === 'CONFIGURACAO_INADEQUADA')
    ? 'CONFIGURACAO_INADEQUADA' : secoes.some(secao => secao.estado === 'CONFIGURACAO_COM_RESSALVAS')
      ? 'CONFIGURACAO_COM_RESSALVAS' : 'CONFIGURACAO_COERENTE';
  return { estado, secoes };
}
