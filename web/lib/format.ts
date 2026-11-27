const dtf = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const df = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' });

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : dtf.format(d);
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '—' : df.format(d);
}

export function formatXp(n: number): string {
  return new Intl.NumberFormat('pt-BR').format(n);
}

export function bonusCap(params: {
  baseXp: number;
  questMaxBonusPercent?: number | null;
  questMaxBonusXp?: number | null;
  seasonMaxBonusPercent?: number | null;
  seasonMaxBonusXp?: number | null;
}): { cap: number; percent: number } {
  const percent = params.questMaxBonusPercent ?? params.seasonMaxBonusPercent ?? 50;
  const byPercent = Math.floor((params.baseXp * percent) / 100);
  const maxXp = params.questMaxBonusXp ?? params.seasonMaxBonusXp ?? null;
  return { cap: maxXp == null ? byPercent : Math.min(byPercent, maxXp), percent };
}

export function lateBaseXp(baseXp: number, latePenaltyPercent: number): number {
  return Math.floor((baseXp * (100 - latePenaltyPercent)) / 100);
}
