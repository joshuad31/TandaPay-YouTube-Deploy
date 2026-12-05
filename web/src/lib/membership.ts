export function membershipControlsDisabled(memberCount: number, maxMembers: number): boolean {
  return memberCount >= maxMembers;
}
