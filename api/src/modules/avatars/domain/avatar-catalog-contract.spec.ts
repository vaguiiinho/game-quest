import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { AVATAR_CATALOG } from './avatar-catalog';

/**
 * Contrato compartilhado API/web: `docs/contracts/avatar-catalog.json` (spec V1.1 §9.1, D11).
 * Paridade completa por igualdade (CA-V3).
 */
type ContractItem = { id: string; slot: string; label: string; requiredRank: string };

const CONTRACT_PATH = resolve(__dirname, '../../../../../docs/contracts/avatar-catalog.json');
const contract = JSON.parse(readFileSync(CONTRACT_PATH, 'utf8')) as ContractItem[];

const SLOTS = [
  'body',
  'hair',
  'face',
  'marking',
  'headwear',
  'cape',
  'outfit',
  'accessory',
  'frame',
  'hairColor',
  'eyeColor',
  'clothColor',
];
const RANKS = ['NOVICE', 'EXPLORER', 'STRATEGIST', 'CHAMPION', 'LEGEND'];

describe('avatar catalog contract (docs/contracts/avatar-catalog.json)', () => {
  it('has well-formed items with unique ids, known slots and ranks', () => {
    expect(contract.length).toBeGreaterThan(0);
    for (const item of contract) {
      expect(Object.keys(item).sort()).toEqual(['id', 'label', 'requiredRank', 'slot']);
      expect(item.id).toMatch(/^[a-z0-9-]+$/);
      expect(item.label.length).toBeGreaterThan(0);
      expect(SLOTS).toContain(item.slot);
      expect(RANKS).toContain(item.requiredRank);
    }
    expect(new Set(contract.map((i) => i.id)).size).toBe(contract.length);
  });

  it('keeps the default face (face-01) unlocked for NOVICE', () => {
    expect(contract.find((i) => i.id === 'face-01')).toMatchObject({
      slot: 'face',
      requiredRank: 'NOVICE',
    });
  });

  it('API catalog is identical to the contract (same ids, same fields; order ignored) - CA-V3', () => {
    const byId = (list: readonly ContractItem[]) => new Map(list.map((i) => [i.id, i] as const));
    expect(AVATAR_CATALOG).toHaveLength(contract.length);
    expect(byId(AVATAR_CATALOG)).toEqual(byId(contract));
  });
});
