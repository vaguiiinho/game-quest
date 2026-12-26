export type SeedDemoSandboxInput = {
  organizerId: string;
  /** Hash de uma senha aleatoria descartada, calculado FORA da transacao (R35). */
  participantPasswordHash: string;
};

export type SeedDemoSandboxOutput = {
  seasonId: string;
  participants: number;
  pendingSubmissions: number;
};

/** Monta o sandbox de exemplo do demo. Deve rodar dentro do UnitOfWork do chamador (R40). */
export interface DemoSandboxSeeder {
  execute(input: SeedDemoSandboxInput): Promise<SeedDemoSandboxOutput>;
}
