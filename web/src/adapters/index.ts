import { getRuntimeConfig } from '../config';
import type { Adapter } from '../types';
import { MockAdapter } from './mock';
import { ViemAdapter } from './viem';

let adapter: Adapter | undefined;
export function getAdapter(): Adapter {
  if (!adapter) {
    adapter = getRuntimeConfig().mode === 'viem' ? new ViemAdapter() : new MockAdapter();
    if (adapter instanceof ViemAdapter) void adapter.loadAbi().catch(error => console.warn('ABI URL not loaded; using bundled proposed ABI', error));
  }
  return adapter;
}
