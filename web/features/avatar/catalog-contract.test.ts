import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CATALOG } from './catalog';

/**
 * Contrato compartilhado API/web: `docs/contracts/avatar-catalog.json` (spec V1.1 §9.1, D11).
 * Paridade completa (CA-V3): mesmo conjunto de itens por `id`, campos idênticos, ordem ignorada.
 * Lido via fs (não `import`) para o build do Next não depender de arquivos fora de `web/`.
 */
type ContractItem = { id: string; slot: string; label: string; requiredRank: string };

const contract = JSON.parse(
  readFileSync(resolve(__dirname, '../../../docs/contracts/avatar-catalog.json'), 'utf8'),
) as ContractItem[];

describe('avatar catalog contract', () => {
  it('has unique ids', () => {
    expect(new Set(contract.map((i) => i.id)).size).toBe(contract.length);
  });

  it('matches the contract exactly (same ids, same fields, order ignored)', () => {
    const sort = <T extends { id: string }>(l: readonly T[]) => [...l].sort((a, b) => a.id.localeCompare(b.id));
    expect(sort(CATALOG)).toEqual(sort(contract));
  });
});
