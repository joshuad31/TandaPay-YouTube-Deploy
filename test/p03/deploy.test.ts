import { describe, expect, it } from 'vitest';
import { assertCommunityLimits, communitySchema, validateSchema } from '../../tools/schema';

const address = (n: number) => `0x${n.toString(16).padStart(40, '0')}`;
const hash = (n: number) => `0x${n.toString(16).padStart(64, '0')}`;
const config = {
  communityName: 'Test community', chain: 'local', chainId: 31337, rpcUrl: 'http://127.0.0.1:8545', explorerUrl: 'http://localhost',
  tokenAddress: address(1), tokenDecimals: 18, tokenProfile: 'DAI_18', tokenSymbol: 'tDAI', timeZone: 'UTC', communityId: hash(2), charterHash: hash(3),
  initialCR: '1200000000000000000000', secretary: address(4), advocate: address(4), successorMemberIds: [2, 3],
  initialMembers: Array.from({ length: 12 }, (_, i) => ({ key: address(100 + i), subgroupId: Math.floor(i / 4) + 1, joiningPledgeHash: hash(200 + i) })),
  initialSubgroups: Array.from({ length: 3 }, (_, i) => ({ leaderMemberId: i * 4 + 1, metadataHash: hash(300 + i) })), confirmations: 1,
};

describe('deployment config schema', () => {
  it('accepts a complete 12-founder, three-subgroup configuration', () => {
    expect(() => validateSchema(config, communitySchema())).not.toThrow();
  });
  it('rejects the retired six-decimal token profile', () => {
    expect(() => validateSchema({ ...config, tokenDecimals: 6 }, communitySchema())).toThrow(/tokenDecimals/);
  });
  it('rejects 71 founders and reports the 70-member limit', () => {
    const members = Array.from({ length: 71 }, (_, i) => ({ key: address(1000 + i), subgroupId: Math.floor(i / 5) + 1, joiningPledgeHash: hash(2000 + i) }));
    expect(() => validateSchema({ ...config, initialMembers: members }, communitySchema())).toThrow(/maxItems|70/);
    expect(() => assertCommunityLimits({ ...config, initialMembers: members }, 70, 17)).toThrow(/exceeds the contract limit of 70/);
  });
  it('rejects text hashes and non-32-byte values', () => {
    expect(() => validateSchema({ ...config, charterHash: 'tandapay-charter-v1' }, communitySchema())).toThrow(/charterHash/);
    expect(() => validateSchema({ ...config, communityId: '0x1234' }, communitySchema())).toThrow(/communityId/);
  });
  it('rejects duplicate founders and insufficient successors', () => {
    const members = [...config.initialMembers]; members[1] = { ...members[0] };
    expect(() => validateSchema({ ...config, initialMembers: members }, communitySchema())).toThrow();
    expect(() => validateSchema({ ...config, successorMemberIds: [2] }, communitySchema())).toThrow(/successorMemberIds/);
  });
});
