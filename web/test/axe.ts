import axe from 'axe-core';

/** Roda o axe-core no container e devolve as violações (jsdom: sem regras de cor/contraste). */
export async function axeViolations(container: HTMLElement) {
  const res = await axe.run(container, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
  return res.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`);
}
