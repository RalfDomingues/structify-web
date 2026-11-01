import type { CenaAnalise, ElementoCena, ResultadoCena } from './modelo-cena';

type Campo = 'carga solicitante' | 'carga resistente' | 'dimensões' | 'quantidade de materiais';

const CAMPOS: Array<{ nome: Campo; selecionar: (elemento: ElementoCena) => ResultadoCena[] }> = [
  {
    nome: 'carga solicitante',
    selecionar: (elemento) =>
      elemento.resultados.filter(
        (resultado) =>
          resultado.grupo === 'VERIFICACAO' &&
          /^(Carga solicitante|Carga e limite resistente)/i.test(resultado.rotulo),
      ),
  },
  {
    nome: 'carga resistente',
    selecionar: (elemento) =>
      elemento.resultados.filter(
        (resultado) =>
          resultado.grupo === 'VERIFICACAO' &&
          /^(Limite resistente|Carga e limite resistente)/i.test(resultado.rotulo),
      ),
  },
  {
    nome: 'dimensões',
    selecionar: (elemento) =>
      elemento.resultados.filter(
        (resultado) => resultado.grupo === 'GEOMETRIA' && /^Dimensões/i.test(resultado.rotulo),
      ),
  },
  {
    nome: 'quantidade de materiais',
    selecionar: (elemento) =>
      elemento.resultados.filter((resultado) => resultado.grupo === 'QUANTITATIVOS'),
  },
];

const VALOR_NAO_CALCULADO =
  /^(Indisponível|Não calculad[oa]|Não se aplica|Não aplicável|Dados insuficientes)/i;

/** Inspeciona os mesmos resultados consumidos pelo painel selecionável nas vistas 2D e 3D. */
export function auditarCamposCena(cena: CenaAnalise): string[] {
  const lacunas: string[] = [];
  const vistas = [
    { nome: '3D', elementos: cena.elementos },
    { nome: '2D', elementos: cena.elementosVista2D ?? cena.elementos },
  ];
  for (const vista of vistas) {
    for (const elemento of vista.elementos) {
      for (const campo of CAMPOS) {
        const resultados = campo.selecionar(elemento);
        const identificacao = `${vista.nome} · ${elemento.id} (${elemento.tipo}) · ${campo.nome}`;
        if (resultados.length === 0) {
          lacunas.push(`${identificacao}: campo ausente`);
          continue;
        }
        if (resultados.some((resultado) => !resultado.valor.trim())) {
          lacunas.push(`${identificacao}: valor vazio`);
          continue;
        }
        if (
          resultados.every((resultado) => VALOR_NAO_CALCULADO.test(resultado.valor)) &&
          !resultados.some(
            (resultado) =>
              resultado.estadoVerificacao && resultado.rastreabilidade.limitacao.trim().length > 10,
          )
        ) {
          lacunas.push(`${identificacao}: indisponibilidade sem motivo`);
        }
      }
    }
  }
  return lacunas;
}

/** Mantém visível a diferença entre um campo apresentado e um cálculo disponível. */
export function listarCamposNaoCalculados(cena: CenaAnalise): Array<{
  elementoId: string;
  tipo: ElementoCena['tipo'];
  campo: Campo;
  valor: string;
  motivo: string;
}> {
  return cena.elementos.flatMap((elemento) =>
    CAMPOS.flatMap((campo) => {
      const resultados = campo.selecionar(elemento);
      if (
        resultados.length === 0 ||
        !resultados.every((resultado) => VALOR_NAO_CALCULADO.test(resultado.valor))
      )
        return [];
      return [
        {
          elementoId: elemento.id,
          tipo: elemento.tipo,
          campo: campo.nome,
          valor: resultados.map((resultado) => resultado.valor).join('; '),
          motivo: resultados.map((resultado) => resultado.rastreabilidade.limitacao).join('; '),
        },
      ];
    }),
  );
}
