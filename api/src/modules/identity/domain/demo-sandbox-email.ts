/** Dominio reservado aos participantes ficticios do sandbox demo (R35/R38, ADR 0010). */
export const DEMO_SANDBOX_DOMAIN = 'demo.gamequest.invalid';

export function isDemoSandboxEmail(email: string): boolean {
  return email.trim().toLowerCase().endsWith(`@${DEMO_SANDBOX_DOMAIN}`);
}
