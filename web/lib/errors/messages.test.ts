import { V1_1_ERROR_CODES, V1_4_ERROR_CODES, V1_5_ERROR_CODES } from '@/lib/api/types';
import { hasMessageForCode, messageForCode } from './messages';

describe('messageForCode', () => {
  it('maps domain codes to pt-BR messages', () => {
    expect(messageForCode('MEMBER_SUSPENDED')).toBe('Você está suspenso e não pode enviar.');
    expect(messageForCode('NOT_WEEKLY_LEADER')).toBe('Apenas o líder da semana envia missões de clã.');
    expect(messageForCode('BONUS_EXCEEDS_CAP')).toBe('Bônus acima do teto.');
  });
  it('falls back for unknown or missing codes', () => {
    expect(messageForCode('NOPE')).toBe('Algo deu errado. Tente novamente.');
    expect(messageForCode(undefined, 'custom')).toBe('custom');
    expect(hasMessageForCode('ITEM_LOCKED')).toBe(true);
  });
  it('covers every domain error code listed in the spec', () => {
    const codes = ['INVALID_CREDENTIALS','EMAIL_ALREADY_IN_USE','USER_NOT_FOUND','USER_IS_ORGANIZER','ALREADY_ENROLLED','CLAN_NOT_FOUND','CLAN_NAME_TAKEN','SEASON_NOT_FOUND','FORBIDDEN_SEASON_SCOPE','SEASON_CLOSED','INVALID_SEASON_STATUS','SEASON_REQUIRES_TWO_CLANS','CLAN_WITHOUT_MEMBERS','QUEST_NOT_DRAFT','DEADLINE_IN_PAST','QUEST_NOT_PUBLISHED','WRONG_QUEST_SCOPE','SEASON_NOT_ACTIVE','MEMBER_SUSPENDED','SUBMISSION_DEADLINE_PASSED','ALREADY_SUBMITTED','EVIDENCE_REQUIRED','INVALID_EVIDENCE_KEY','EVIDENCE_NOT_UPLOADED','INVALID_EVIDENCE_TYPE','EVIDENCE_TOO_LARGE','SUBMISSION_NOT_FOUND','SUBMISSION_NOT_PENDING','BONUS_EXCEEDS_CAP','BONUS_JUSTIFICATION_REQUIRED','YELLOW_CARD_ALREADY_PENDING','INVALID_SUSPENSION_PERIOD','TOKEN_ALREADY_USED','CANNOT_TARGET_SELF','TARGET_NOT_IN_CLAN','NOT_A_MEMBER','ITEM_NOT_FOUND','ITEM_LOCKED','SEASON_NOT_CLOSED','NOT_WEEKLY_LEADER'];
    for (const c of codes) expect(hasMessageForCode(c)).toBe(true);
  });
  it('covers every V1.1 error code (frozen contract)', () => {
    for (const c of V1_1_ERROR_CODES) expect(hasMessageForCode(c)).toBe(true);
  });
  it('covers every V1.4 error code with the spec copy', () => {
    for (const c of V1_4_ERROR_CODES) expect(hasMessageForCode(c)).toBe(true);
    expect(messageForCode('DEMO_ACCOUNT_RESTRICTED')).toBe('Recurso indisponível na conta demo.');
    expect(messageForCode('CANNOT_MODIFY_DEMO')).toBe('A conta demo não pode ser alterada.');
    expect(messageForCode('USER_IS_DEMO')).toBe('A conta demo não pode ser inscrita em temporadas.');
  });
  it('covers every V1.5 error code', () => {
    for (const c of V1_5_ERROR_CODES) expect(hasMessageForCode(c)).toBe(true);
    expect(messageForCode('DEMO_SEASON_LIMIT')).toMatch(/no máximo 5 temporadas/);
    expect(messageForCode('EMAIL_DOMAIN_RESERVED')).toMatch(/domínio de e-mail é reservado/);
  });
  it('tells pending and deactivated accounts apart', () => {
    expect(messageForCode('ACCOUNT_PENDING_APPROVAL')).toMatch(/aguardando aprovação/i);
    expect(messageForCode('ACCOUNT_DEACTIVATED')).toBe('Conta desativada. Fale com o administrador.');
  });
});
