export type AcaoEditor3d =
  | { tipo: 'PAREDE' }
  | { tipo: 'VIGA' }
  | { tipo: 'PILAR' }
  | { tipo: 'PAREDE_ADICIONAL'; id: number }
  | { tipo: 'ABERTURA_ADICIONAL'; id: number; indice: number }
  | { tipo: 'REDIMENSIONAR_ABERTURA_ADICIONAL'; id: number; indice: number }
  | { tipo: 'REDIMENSIONAR_PAREDE_ADICIONAL'; id: number }
  | { tipo: 'ABERTURA'; indice: number }
  | { tipo: 'REDIMENSIONAR_PAREDE' }
  | { tipo: 'REDIMENSIONAR_ABERTURA'; indice: number };
