/** Dados necessários para solicitar uma confirmação ao adaptador de interface. */
export interface ConfirmacaoPagina {
  titulo: string;
  mensagem: string;
  confirmar: string;
  perigosa?: boolean;
  executar: () => void;
}
