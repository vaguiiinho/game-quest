import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { availableDemoParticipants, DEMO_PARTICIPANTS } from './demo-participants';

/** Contrato compartilhado API/web (spec V1.5 §4). Lido via fs para o build não depender de fora de `web/`. */
const contract = JSON.parse(readFileSync(resolve(__dirname, '../../docs/contracts/demo-participants.json'), 'utf8')) as unknown;

describe('demo participants contract', () => {
  it('matches the contract exactly', () => {
    expect(DEMO_PARTICIPANTS).toEqual(contract);
  });

  it('filters out the enrolled participants by name', () => {
    expect(availableDemoParticipants([])).toEqual(DEMO_PARTICIPANTS);
    const left = availableDemoParticipants([{ name: 'Lia Aurora' }, { name: 'Davi Névoa' }]);
    expect(left).toHaveLength(6);
    expect(left.map((p) => p.name)).not.toContain('Lia Aurora');
    expect(availableDemoParticipants(DEMO_PARTICIPANTS)).toEqual([]);
  });
});
