/** Tokens de movimento (espelham `--duration-*` e `--ease-game` do globals.css). Spec V1.1 §10. */
export const DURATION = { fast: 0.15, base: 0.25, slow: 0.5, celebrate: 1.2 } as const;
export const EASE_OUT = [0.16, 1, 0.3, 1] as const;
export const SPRING = { type: 'spring', stiffness: 300, damping: 30 } as const;

/** Transição com duração/easing padrão. */
export const tween = (duration: number = DURATION.base, delay = 0) => ({ duration, delay, ease: EASE_OUT });
