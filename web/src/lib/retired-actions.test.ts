import { describe, expect, it } from 'vitest';
import { isRetiredMemberKeyAction } from './retired-actions';

describe('retired member-key drafts', () => {
  it('recognizes the retired action and both removed selectors', () => {
    expect(isRetiredMemberKeyAction('A27')).toBe(true);
    expect(isRetiredMemberKeyAction('A27', 'replaceMemberKey')).toBe(true);
    expect(isRetiredMemberKeyAction('legacy', 'replaceMemberKey')).toBe(true);
    expect(isRetiredMemberKeyAction('legacy', 'keyRotationDigest')).toBe(true);
  });

  it('does not block ordinary admission or unrelated role actions', () => {
    expect(isRetiredMemberKeyAction('A03', 'inviteMember')).toBe(false);
    expect(isRetiredMemberKeyAction('A28', 'setAdvocate')).toBe(false);
  });
});
