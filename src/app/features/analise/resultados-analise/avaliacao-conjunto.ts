import type { EstadoAvaliacao } from '../../../core/api/analise-geometrica.models';
import type { CenaAnalise } from '../../exploracao/modelo-cena/modelo-cena';
import type { AnaliseParedeConjunto } from '../formulario-analise/analise-conjunto';

export interface SecaoAvaliacaoConjunto {
  id: number | null;
  rotulo: string;
  estado: EstadoAvaliacao;
  impedimentos: { texto: string; elementoId: string }[];
  ressalvas: string[];
  criteriosAtendidos: string[];
}

export function avaliarConjunto(analises: AnaliseParedeConjunto[], cena: CenaAnalise | null) {
  const secoes: SecaoAvaliacaoConjunto[] = analises.map(analise => {
    const avaliacao = analise.resultado.avaliacaoConfiguracao;
    const prefixo = analise.id === null ? 'principal:' : `${analise.id}:`;
    const elementos = cena?.elementos.filter(elemento => elemento.id.startsWith(prefixo)) ?? [];
    const primeiro = elementos.find(elemento => elemento.tipo === 'PAREDE')?.id ?? '';
    const impedimentos = (avaliacao?.impedimentos ?? []).map(texto => {
      const referencia = texto.match(/\b(Porta|Janela|Verga|Contraverga|Viga|Pilar)\s+(\d+)\b/i);
      const id = referencia ? `${prefixo}${referencia[1].toLowerCase()}-${referencia[2]}` : '';
      return { texto, elementoId: id && elementos.some(elemento => elemento.id === id) ? id : primeiro };
    });
    for (const elemento of elementos) {
      const limite = elemento.resultados.find(resultado =>
        resultado.rotulo.includes('Limite resistente') && resultado.estadoVerificacao === 'NAO_ATENDIDO');
      if (!limite) continue;
      const carga = elemento.resultados.find(resultado =>
        resultado.rotulo.includes('Carga solicitante'));
      const texto = `${elemento.rotulo}: solicitação ${carga?.valor ?? 'acima do limite'} > limite resistente ${limite.valor}.`;
      if (!impedimentos.some(impedimento => impedimento.texto.includes(limite.valor)
        && impedimento.texto.includes(carga?.valor ?? ''))) impedimentos.push({ texto, elementoId: elemento.id });
    }
    return { id: analise.id, rotulo: analise.rotulo,
      estado: impedimentos.length ? 'CONFIGURACAO_INADEQUADA' as const
        : avaliacao?.estado ?? 'CONFIGURACAO_COM_RESSALVAS',
      impedimentos, ressalvas: avaliacao?.ressalvas ?? [],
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
  const estado: EstadoAvaliacao = secoes.some(secao => secao.estado === 'CONFIGURACAO_INADEQUADA')
    ? 'CONFIGURACAO_INADEQUADA' : secoes.some(secao => secao.estado === 'CONFIGURACAO_COM_RESSALVAS')
      ? 'CONFIGURACAO_COM_RESSALVAS' : 'CONFIGURACAO_COERENTE';
  return { estado, secoes };
}
