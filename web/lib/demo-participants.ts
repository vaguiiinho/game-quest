import type { Member } from '@/lib/api/types';

export type DemoParticipant = { name: string; email: string };

/**
 * Participantes fictícios da conta demo (R35). Espelha `docs/contracts/demo-participants.json`
 * (paridade coberta por teste).
 */
export const DEMO_PARTICIPANTS: readonly DemoParticipant[] = [
  { name: 'Lia Aurora', email: 'lia@demo.gamequest.invalid' },
  { name: 'Caio Trovão', email: 'caio@demo.gamequest.invalid' },
  { name: 'Nina Brisa', email: 'nina@demo.gamequest.invalid' },
  { name: 'Theo Rocha', email: 'theo@demo.gamequest.invalid' },
  { name: 'Maya Estrela', email: 'maya@demo.gamequest.invalid' },
  { name: 'Ravi Chama', email: 'ravi@demo.gamequest.invalid' },
  { name: 'Iara Maré', email: 'iara@demo.gamequest.invalid' },
  { name: 'Davi Névoa', email: 'davi@demo.gamequest.invalid' },
];

/** Fictícios ainda não inscritos na temporada. `GET .../members` não traz e-mail: compara por nome. */
export function availableDemoParticipants(members: readonly Pick<Member, 'name'>[]): DemoParticipant[] {
  const enrolled = new Set(members.map((m) => m.name));
  return DEMO_PARTICIPANTS.filter((p) => !enrolled.has(p.name));
}
