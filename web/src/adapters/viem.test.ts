import { describe, expect, it } from 'vitest';
import { decodeFunctionData, encodeFunctionData } from 'viem';
import { ViemAdapter } from './viem';
import { getRuntimeConfig } from '../config';
import { createMockSnapshot } from '../data/mock';
import { approvalPlan, defaultPlan, premiumPlan } from '../lib/plans';
import type { TransactionPlan } from '../types';

const community = '0x1234567890123456789012345678901234567890' as const;
const account = '0x0000000000000000000000000000000000000001' as const;
const token = '0x0000000000000000000000000000000000000002' as const;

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

  it('approves the exact 18-decimal raw amount and registers the token with 18 decimals', async () => {
    const config = getRuntimeConfig(); config.chainId = 31337; config.communityAddress = community; config.tokenAddress = token; config.tokenSymbol = 'tDAI';
    const adapter = new ViemAdapter() as any; adapter.account = account;
    let approved: any; let watched: any;
    adapter.publicClient = {
      waitForTransactionReceipt: async () => ({ status: 'success' }),
      readContract: async ({ address: at, functionName }: any) => at.toLowerCase() === community.toLowerCase() ? token : 'tDAI',
    };
    adapter.walletClient = { writeContract: async (tx: any) => { approved = tx; return `0x${'2'.repeat(64)}`; } };
    adapter.provider = { request: async (tx: any) => { watched = tx; return true; } };
    const raw = '1234567890123456789';
    await adapter.approve(approvalPlan(createMockSnapshot(), raw));
    expect(approved.args).toEqual([community, BigInt(raw)]);
    await adapter.watchAsset();
    expect(watched.params.options.decimals).toBe(18);
    expect(watched.params.options.symbol).toBe('tDAI');
  });

  it('rejects a six-decimal token during identity verification', async () => {
    const config = getRuntimeConfig(); config.chainId = 31337; config.communityAddress = community; config.tokenAddress = token; config.tokenSymbol = 'DAI';
    const adapter = new ViemAdapter() as any;
    adapter.publicClient = {
      getChainId: async () => 31337, getCode: async () => '0x12',
      readContract: async ({ address: at, functionName }: any) => at.toLowerCase() === community.toLowerCase() ? token : functionName === 'decimals' ? 6 : 'DAI',
    };
    await expect(adapter.verifyIdentity()).rejects.toThrow(/18-decimal/);
  });

  it('encodes payPremium maxAmount as the exact bigint raw amount', async () => {
    const config = getRuntimeConfig(); config.chainId = 31337; config.communityAddress = community; config.tokenAddress = token; config.tokenSymbol = 'tDAI';
    const adapter = new ViemAdapter() as any; adapter.account = account;
    const pay = { type: 'function', name: 'payPremium', stateMutability: 'nonpayable', inputs: [
      { name: 'periodId', type: 'uint256' }, { name: 'maxAmount', type: 'uint256' }, { name: 'nonce', type: 'uint256' }, { name: 'appSentAutopay', type: 'bool' },
    ], outputs: [] };
    adapter.abi = [pay]; let sent: any;
    adapter.publicClient = { readContract: async ({ functionName }: any) => functionName === 'memberIdByKey' ? 1n : { nonce: 7n } };
    adapter.walletClient = { sendTransaction: async (tx: any) => { sent = tx; return `0x${'3'.repeat(64)}`; } };
    const raw = '2001234567890123456789';
    await adapter.execute(premiumPlan(createMockSnapshot(), raw));
    const decoded = decodeFunctionData({ abi: [pay] as any, data: sent.data });
    expect(decoded.args[1]).toBe(BigInt(raw));
    expect(decoded.args[2]).toBe(8n);
  });

});

