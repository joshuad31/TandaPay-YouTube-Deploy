import { describe, expect, it } from 'vitest';
import { encodeFunctionData } from 'viem';
import { ViemAdapter } from './viem';
import { getRuntimeConfig } from '../config';
import { createMockSnapshot } from '../data/mock';
import { defaultPlan } from '../lib/plans';
import type { TransactionPlan } from '../types';

const community = '0x1234567890123456789012345678901234567890' as const;
const account = '0x0000000000000000000000000000000000000001' as const;

describe('actual Viem adapter overload execution', () => {
  it('encodes canonical syncTime(uint256) even when a no-arg overload is present', async () => {
    const config = getRuntimeConfig();
    config.chainId = 31337; config.communityAddress = community;
    const adapter = new ViemAdapter() as any;
    adapter.account = account;
    adapter.publicClient = {};
    let sent: any;
    adapter.walletClient = { sendTransaction: async (tx: any) => { sent = tx; return `0x${'1'.repeat(64)}`; } };
    const noArg = { type: 'function', name: 'syncTime', stateMutability: 'nonpayable', inputs: [], outputs: [] };
    const bounded = { type: 'function', name: 'syncTime', stateMutability: 'nonpayable', inputs: [{ name: 'maxSteps', type: 'uint256' }], outputs: [{ name: 'complete', type: 'bool' }] };
    adapter.abi = [noArg, bounded];
    const base = defaultPlan(createMockSnapshot(), 'sync');
    const plan: TransactionPlan = { ...base, functionName: 'syncTime', functionSignature: 'syncTime(uint256)', args: [1] };
    await adapter.execute(plan);
    const expected = encodeFunctionData({ abi: [bounded] as any, functionName: 'syncTime', args: [1n] } as any);
    expect(sent.to).toBe(community);
    expect(sent.data).toBe(expected);
    expect(sent.data.slice(0, 10)).not.toBe(encodeFunctionData({ abi: [noArg] as any, functionName: 'syncTime' } as any).slice(0, 10));
  });
});
