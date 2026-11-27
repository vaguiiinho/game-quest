const MESSAGES: Record<string, string> = {
  INVALID_CREDENTIALS: 'E-mail ou senha inválidos.',
  EMAIL_ALREADY_IN_USE: 'Este e-mail já está em uso.',
  VALIDATION_ERROR: 'Verifique os campos informados.',
  UNAUTHORIZED: 'Sua sessão expirou. Entre novamente.',
  FORBIDDEN_ROLE: 'Você não tem permissão para esta ação.',
  FORBIDDEN_SEASON_SCOPE: 'Você não tem acesso a esta temporada.',
  NOT_A_MEMBER: 'Você não participa desta temporada.',
  USER_NOT_FOUND: 'Nenhum participante encontrado com este e-mail.',
  USER_IS_ORGANIZER: 'Organizadores não podem ser inscritos como membros.',
  ALREADY_ENROLLED: 'Este participante já está inscrito na temporada.',
  CLAN_NOT_FOUND: 'Clã não encontrado.',
  CLAN_NAME_TAKEN: 'Já existe um clã com este nome na temporada.',
  CLAN_WITHOUT_MEMBERS: 'Todos os clãs precisam ter ao menos um membro.',
  SEASON_NOT_FOUND: 'Temporada não encontrada.',
  SEASON_CLOSED: 'A temporada já foi encerrada.',
  SEASON_NOT_ACTIVE: 'A temporada não está ativa.',
  SEASON_NOT_CLOSED: 'Os resultados saem quando a temporada for encerrada.',
  SEASON_REQUIRES_TWO_CLANS: 'A temporada precisa de ao menos dois clãs para ser ativada.',
  INVALID_SEASON_STATUS: 'Esta ação não é permitida no status atual da temporada.',
  QUEST_NOT_DRAFT: 'Missões publicadas não podem ser editadas.',
  QUEST_NOT_PUBLISHED: 'Esta missão ainda não foi publicada.',
  QUEST_NOT_FOUND: 'Missão não encontrada.',
  DEADLINE_IN_PAST: 'O prazo precisa estar no futuro.',
  WRONG_QUEST_SCOPE: 'Escopo de missão incompatível.',
  SUBMISSION_DEADLINE_PASSED: 'O prazo desta missão já passou.',
  ALREADY_SUBMITTED: 'Você já enviou esta missão.',
  EVIDENCE_REQUIRED: 'Esta missão exige ao menos uma evidência.',
  INVALID_EVIDENCE_TYPE: 'Tipo de arquivo não permitido (use JPG, PNG, WEBP ou PDF).',
  INVALID_EVIDENCE_KEY: 'Evidência inválida. Envie o arquivo novamente.',
  EVIDENCE_TOO_LARGE: 'Arquivo acima de 10 MB.',
  EVIDENCE_NOT_UPLOADED: 'Não encontramos o arquivo enviado. Tente de novo.',
  MEMBER_SUSPENDED: 'Você está suspenso e não pode enviar.',
  NOT_WEEKLY_LEADER: 'Apenas o líder da semana envia missões de clã.',
  SUBMISSION_NOT_FOUND: 'Entrega não encontrada.',
  SUBMISSION_NOT_PENDING: 'Outra avaliação já foi registrada para esta entrega.',
  BONUS_EXCEEDS_CAP: 'Bônus acima do teto.',
  BONUS_JUSTIFICATION_REQUIRED: 'Justifique o bônus de superação (mín. 10 caracteres).',
  YELLOW_CARD_ALREADY_PENDING: 'Este membro já tem um cartão amarelo pendente.',
  INVALID_SUSPENSION_PERIOD: 'A suspensão deve terminar no futuro e em até 30 dias.',
  TOKEN_ALREADY_USED: 'O token desta semana já foi usado.',
  CANNOT_TARGET_SELF: 'Você não pode reconhecer a si mesmo.',
  TARGET_NOT_IN_CLAN: 'O membro escolhido não pertence ao clã.',
  ITEM_NOT_FOUND: 'Item de avatar inexistente.',
  ITEM_LOCKED: 'Item bloqueado: patente insuficiente.',
  NETWORK_ERROR: 'Não foi possível falar com o servidor. Tente novamente.',
  UNKNOWN_ERROR: 'Algo deu errado. Tente novamente.',
};

export function messageForCode(code: string | undefined | null, fallback?: string): string {
  if (code && MESSAGES[code]) return MESSAGES[code];
  return fallback && fallback.length > 0 ? fallback : MESSAGES.UNKNOWN_ERROR!;
}

export function hasMessageForCode(code: string): boolean {
  return code in MESSAGES;
}
