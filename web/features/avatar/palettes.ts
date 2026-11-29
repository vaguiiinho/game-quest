/** Presets livres do editor (V1.3 §5.6). Fora do contrato da API: hex é livre (NOVICE). Cores raras vêm do catálogo (`hc-*`/`ec-*`/`cc-*`). */
export type Preset = { value: string; label: string };

export const HAIR_PRESETS: readonly Preset[] = [
  { value: '#1C1917', label: 'Preto' },
  { value: '#4A2C17', label: 'Castanho escuro' },
  { value: '#8B5A2B', label: 'Castanho' },
  { value: '#B45309', label: 'Ruivo' },
  { value: '#D6A756', label: 'Loiro' },
  { value: '#F3E3B5', label: 'Platinado' },
  { value: '#9CA3AF', label: 'Grisalho' },
  { value: '#2563EB', label: 'Azul' },
  { value: '#DB2777', label: 'Rosa' },
  { value: '#059669', label: 'Verde' },
];

export const EYE_PRESETS: readonly Preset[] = [
  { value: '#0F172A', label: 'Escuro' },
  { value: '#5B3A1A', label: 'Castanho' },
  { value: '#1D4ED8', label: 'Azul' },
  { value: '#15803D', label: 'Verde' },
  { value: '#6B7280', label: 'Cinza' },
];

export const CLOTH_PRESETS: readonly Preset[] = [
  { value: 'clan', label: 'Cor do clã' },
  { value: '#1E3A8A', label: 'Anil' },
  { value: '#7F1D1D', label: 'Vinho' },
  { value: '#14532D', label: 'Floresta' },
  { value: '#4C1D95', label: 'Púrpura' },
  { value: '#78350F', label: 'Couro' },
  { value: '#334155', label: 'Ardósia' },
];

/** Fundo CSS do swatch de uma cor rara (mesmos gradientes do SVG). */
export const RARE_SWATCH_BG: Record<string, string> = {
  'hc-silver': 'linear-gradient(#F8FAFC,#CBD5E1,#64748B)',
  'hc-gold': 'linear-gradient(#FEF08A,#FACC15,#A16207)',
  'hc-arcane': 'linear-gradient(135deg,#C084FC,#F472B6,#FBBF24)',
  'ec-amber': 'radial-gradient(circle,#FCD34D 0 25%,#F59E0B 26%)',
  'ec-ruby': 'radial-gradient(circle,#DC2626 0 55%,#7F1D1D 60%)',
  'ec-arcane': 'linear-gradient(135deg,#C084FC,#F472B6,#FBBF24)',
  'cc-silver': 'linear-gradient(#F8FAFC,#CBD5E1,#64748B)',
  'cc-gold': 'linear-gradient(#FEF08A,#FACC15,#A16207)',
  'cc-arcane': 'linear-gradient(135deg,#C084FC,#F472B6,#FBBF24)',
};
