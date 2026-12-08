export function isRetiredMemberKeyAction(actionId: string, functionName?: string): boolean {
  return actionId === 'A27' || functionName === 'replaceMemberKey' || functionName === 'keyRotationDigest';
}

export const retiredMemberKeyMessage = 'Key replacement was retired on December 8, 2026. Restore the same approved key, or request normal admission for a different address.';
