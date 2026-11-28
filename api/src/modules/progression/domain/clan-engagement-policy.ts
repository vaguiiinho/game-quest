/**
 * R12: o cla esta 100% engajado quando ha ao menos um membro elegivel e todos concluiram
 * (APPROVED ou VOIDED_BY_CARD, no prazo). Clan sem elegiveis nao recebe.
 */
export function isFullyEngaged(
  eligibleMemberIds: readonly string[],
  completedOnTimeMemberIds: Iterable<string>,
): boolean {
  if (eligibleMemberIds.length === 0) return false;
  const completed = new Set(completedOnTimeMemberIds);
  return eligibleMemberIds.every((id) => completed.has(id));
}
