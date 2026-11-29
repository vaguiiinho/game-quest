import { z } from 'zod';

const emptyToUndefined = (v: unknown) => (v === '' || v === null ? undefined : v);
const int = () => z.preprocess((v) => (v === '' || v == null ? undefined : Number(v)), z.number({ error: 'Informe um número' }).int('Use um número inteiro'));
const optionalInt = (min = 0, max = Number.MAX_SAFE_INTEGER) =>
  z.preprocess(
    (v) => (v === '' || v == null ? undefined : Number(v)),
    z.number().int('Use um número inteiro').min(min).max(max).optional(),
  );
const id = (label = 'Identificador') => z.string().min(1, `${label} obrigatório`);
const isoDate = z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'Data inválida');

export const hexColor = z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Use o formato #RRGGBB');

export const loginSchema = z.object({
  email: z.string().trim().min(1, 'Informe o e-mail').email('E-mail inválido'),
  password: z.string().min(1, 'Informe a senha'),
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Mínimo de 2 caracteres').max(80, 'Máximo de 80 caracteres'),
  email: z.string().trim().min(1, 'Informe o e-mail').email('E-mail inválido').max(254),
  password: z
    .string()
    .min(8, 'Mínimo de 8 caracteres')
    .max(72, 'Máximo de 72 caracteres')
    .regex(/[A-Za-z]/, 'Inclua ao menos uma letra')
    .regex(/\d/, 'Inclua ao menos um número'),
});

export const reasonField = z.string().trim().min(10, 'Mínimo de 10 caracteres').max(500, 'Máximo de 500 caracteres');

export const submitQuestSchema = z.object({
  questId: id('Missão'),
  seasonId: id('Temporada'),
  text: z.preprocess(emptyToUndefined, z.string().max(5000, 'Máximo de 5000 caracteres').optional()),
  evidenceKeys: z.array(z.string().min(1)).max(10, 'No máximo 10 evidências'),
});

export const evidenceRequestSchema = z.object({
  questId: id('Missão'),
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'application/pdf'], {
    error: 'Tipo de arquivo não permitido (JPG, PNG, WEBP ou PDF)',
  }),
  size: z.number().int().positive().max(10 * 1024 * 1024, 'Arquivo acima de 10 MB'),
});

export const approveSchema = z
  .object({
    seasonId: id('Temporada'),
    submissionId: id('Entrega'),
    bonusXp: z.preprocess((v) => (v === '' || v == null ? 0 : Number(v)), z.number({ error: 'Informe um número' }).int('Use um número inteiro').min(0, 'Bônus não pode ser negativo')),
    bonusJustification: z.preprocess(emptyToUndefined, z.string().trim().max(1000, 'Máximo de 1000 caracteres').optional()),
    feedback: z.preprocess(emptyToUndefined, z.string().trim().max(1000).optional()),
  })
  .superRefine((v, ctx) => {
    if (v.bonusXp > 0 && (v.bonusJustification ?? '').length < 10) {
      ctx.addIssue({
        code: 'custom',
        path: ['bonusJustification'],
        message: 'Justifique o bônus (mín. 10 caracteres)',
      });
    }
  });

export const rejectSchema = z.object({
  seasonId: id('Temporada'),
  submissionId: id('Entrega'),
  feedback: z.string().trim().min(10, 'Mínimo de 10 caracteres').max(1000, 'Máximo de 1000 caracteres'),
});

const MAX_SUSPENSION_MS = 30 * 24 * 60 * 60 * 1000;
export const cardSchema = z
  .object({
    seasonId: id('Temporada'),
    memberId: id('Membro'),
    type: z.enum(['YELLOW', 'RED']),
    reason: reasonField,
    suspendedUntil: z.preprocess(emptyToUndefined, isoDate.optional()),
  })
  .superRefine((v, ctx) => {
    if (v.type !== 'RED') return;
    if (!v.suspendedUntil) {
      ctx.addIssue({ code: 'custom', path: ['suspendedUntil'], message: 'Informe até quando vai a suspensão' });
      return;
    }
    const until = Date.parse(v.suspendedUntil);
    const now = Date.now();
    if (until <= now) ctx.addIssue({ code: 'custom', path: ['suspendedUntil'], message: 'A suspensão deve terminar no futuro' });
    else if (until > now + MAX_SUSPENSION_MS)
      ctx.addIssue({ code: 'custom', path: ['suspendedUntil'], message: 'Máximo de 30 dias' });
  });

export const adjustXpSchema = z.object({
  seasonId: id('Temporada'),
  target: z.enum(['MEMBER', 'CLAN']),
  targetId: id('Alvo'),
  delta: int().pipe(
    z
      .number()
      .refine((n) => n !== 0, 'O ajuste não pode ser zero')
      .refine((n) => Math.abs(n) <= 100000, 'Máximo de 100000'),
  ),
  reason: reasonField,
});

export const recognitionTokenSchema = z.object({
  seasonId: id('Temporada'),
  targetMemberId: id('Colega'),
  reason: reasonField,
});

export const seasonSchema = z
  .object({
    name: z.string().trim().min(3, 'Mínimo de 3 caracteres').max(80, 'Máximo de 80 caracteres'),
    startsAt: isoDate,
    endsAt: isoDate,
    latePenaltyPercent: optionalInt(0, 100),
    maxBonusPercent: optionalInt(0, 100),
    maxBonusXp: optionalInt(0),
    clanFullBonusXp: optionalInt(0),
    recognitionTokenXp: optionalInt(0),
    timezone: z.preprocess(emptyToUndefined, z.string().optional()),
  })
  .superRefine((v, ctx) => {
    if (Date.parse(v.endsAt) <= Date.parse(v.startsAt))
      ctx.addIssue({ code: 'custom', path: ['endsAt'], message: 'O fim deve ser depois do início' });
    if (v.timezone) {
      try {
        new Intl.DateTimeFormat('pt-BR', { timeZone: v.timezone });
      } catch {
        ctx.addIssue({ code: 'custom', path: ['timezone'], message: 'Fuso horário inválido' });
      }
    }
  });

export const clanSchema = z.object({
  seasonId: id('Temporada'),
  clanId: z.preprocess(emptyToUndefined, z.string().optional()),
  name: z.string().trim().min(2, 'Mínimo de 2 caracteres').max(40, 'Máximo de 40 caracteres'),
  colorHex: hexColor,
  /** `undefined` = não alterar; `null` = remover o brasão; string = nova chave enviada. */
  crestKey: z.string().min(1).nullable().optional(),
});

export const crestUploadSchema = z.object({
  seasonId: id('Temporada'),
  contentType: z.enum(['image/png', 'image/jpeg', 'image/webp'], { error: 'Tipo de brasão não permitido (PNG, JPG ou WebP)' }),
  size: z.number().int().positive().max(2 * 1024 * 1024, 'Brasão acima de 2 MB'),
});

export const userIdSchema = z.object({ userId: id('Usuário') });
export const changeRoleSchema = z.object({
  userId: id('Usuário'),
  role: z.enum(['ORGANIZER', 'PARTICIPANT'], { error: 'Papel inválido' }),
});

export const enrollSchema = z.object({
  seasonId: id('Temporada'),
  clanId: id('Clã'),
  participantEmail: z.string().trim().min(1, 'Informe o e-mail').email('E-mail inválido'),
});

export const assignLeaderSchema = z.object({ seasonId: id('Temporada'), clanId: id('Clã'), memberId: id('Membro') });

export const questSchema = z.object({
  seasonId: id('Temporada'),
  questId: z.preprocess(emptyToUndefined, z.string().optional()),
  scope: z.enum(['INDIVIDUAL_GLOBAL', 'CLAN_COLLECTIVE']),
  title: z.string().trim().min(3, 'Mínimo de 3 caracteres').max(120, 'Máximo de 120 caracteres'),
  description: z.string().max(5000, 'Máximo de 5000 caracteres').default(''),
  baseXp: int().pipe(z.number().min(1, 'XP base deve ser maior que zero')),
  deadline: isoDate,
  allowLate: z.boolean().default(false),
  requiresEvidence: z.boolean().default(false),
  maxBonusPercent: optionalInt(0, 100),
  maxBonusXp: optionalInt(0),
});

/** Cor de avatar (V1.3 R29): `#RRGGBB`, id raro (`hc-`/`ec-`/`cc-`) ou `'clan'` (so tecido; validado pela API). */
export const avatarColor = z
  .string()
  .regex(/^(#[0-9A-Fa-f]{6}|(hc|ec|cc)-[a-z]+|clan)$/, 'Cor inválida');

export const avatarSchema = z.object({
  body: id('Corpo'),
  hair: id('Cabelo'),
  hairColor: avatarColor,
  outfit: id('Roupa'),
  accessories: z
    .array(z.string())
    .max(3, 'No máximo 3 acessórios')
    .refine((a) => new Set(a).size === a.length, 'Acessórios repetidos'),
  frame: id('Moldura'),
  face: id('Rosto').optional(),
  marking: z.string().min(1).nullable().optional(),
  headwear: z.string().min(1).nullable().optional(),
  cape: z.string().min(1).nullable().optional(),
  eyeColor: avatarColor.optional(),
  clothColor: avatarColor.optional(),
});

export type FieldErrors = Record<string, string>;

export function toFieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) {
    const key = issue.path.join('.') || '_form';
    if (!(key in out)) out[key] = issue.message;
  }
  return out;
}
