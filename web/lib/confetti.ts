/** Confetti sob demanda (import dinâmico); respeita prefers-reduced-motion e dispara 1x por chave. */
export async function fireConfetti(key: string, colors: string[], opts: { particleCount?: number; twin?: boolean } = {}) {
  if (typeof window === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const storageKey = `confetti:${key}`;
  try {
    if (window.sessionStorage.getItem(storageKey)) return;
    window.sessionStorage.setItem(storageKey, '1');
  } catch {
    /* sessionStorage indisponível: segue sem guarda */
  }
  const confetti = (await import('canvas-confetti')).default;
  const base = { colors, disableForReducedMotion: true, zIndex: 40, particleCount: opts.particleCount ?? 80 };
  if (opts.twin) {
    confetti({ ...base, angle: 60, spread: 70, origin: { x: 0, y: 0.8 } });
    confetti({ ...base, angle: 120, spread: 70, origin: { x: 1, y: 0.8 } });
  } else {
    confetti({ ...base, spread: 80, origin: { y: 0.4 } });
  }
}
