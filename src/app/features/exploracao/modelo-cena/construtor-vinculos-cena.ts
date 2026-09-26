import { VinculoCena } from './modelo-cena';

export class ConstrutorVinculosCena {
  private readonly vinculos: VinculoCena[] = [];

  adicionar(origemId: string, destinoId: string, rotulo: string): void {
    this.vinculos.push({ origemId, destinoId, rotulo });
  }

  listar(): VinculoCena[] {
    return [...this.vinculos];
  }
}
