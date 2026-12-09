import type { Address } from './types';

export interface RuntimeConfig {
  mode: 'mock' | 'viem';
  chainId?: number;
  rpcUrl?: string;
  communityAddress?: Address;
  deployerAgent?: Address;
  communityId?: `0x${string}`;
  tokenAddress?: Address;
  tokenSymbol?: string;
  tokenDecimals?: number;
  tokenProfile?: 'DAI_18';
  communityName?: string;
  explorerUrl?: string;
  evidenceBaseUrl?: string;
  corpusUrl?: string;
  deploymentBlock?: number;
  logChunkSize?: number;
  confirmations?: number;
  abiUrl?: string;
}

export const CHAINS = {
  31337: { name: 'Anvil', rpc: 'http://127.0.0.1:8545', explorer: '', native: 'ETH' },
  8453: { name: 'Base', rpc: 'https://mainnet.base.org', explorer: 'https://basescan.org', native: 'ETH' },
  137: { name: 'Polygon', rpc: 'https://polygon-rpc.com', explorer: 'https://polygonscan.com', native: 'POL' },
  84532: { name: 'Base Sepolia', rpc: 'https://sepolia.base.org', explorer: 'https://sepolia.basescan.org', native: 'ETH' },
  80002: { name: 'Polygon Amoy', rpc: 'https://rpc-amoy.polygon.technology', explorer: 'https://amoy.polygonscan.com', native: 'POL' },
} as const;

const env = import.meta.env;
const envConfig: RuntimeConfig = {
  mode: (env.VITE_ADAPTER_MODE as RuntimeConfig['mode']) || 'mock',
  chainId: Number(env.VITE_CHAIN_ID || 8453),
  rpcUrl: env.VITE_RPC_URL,
  communityAddress: env.VITE_COMMUNITY_ADDRESS as Address | undefined,
  tokenAddress: env.VITE_TOKEN_ADDRESS as Address | undefined,
  tokenSymbol: env.VITE_TOKEN_SYMBOL,
  tokenDecimals: env.VITE_TOKEN_DECIMALS ? Number(env.VITE_TOKEN_DECIMALS) : undefined,
  tokenProfile: env.VITE_TOKEN_PROFILE as RuntimeConfig['tokenProfile'],
  communityName: env.VITE_COMMUNITY_NAME,
  explorerUrl: env.VITE_EXPLORER_URL,
  evidenceBaseUrl: env.VITE_EVIDENCE_BASE_URL,
  corpusUrl: env.VITE_CORPUS_URL,
  deploymentBlock: Number(env.VITE_DEPLOYMENT_BLOCK || 0),
  logChunkSize: Number(env.VITE_LOG_CHUNK_SIZE || 10000),
  confirmations: Number(env.VITE_CONFIRMATIONS || 1),
  abiUrl: env.VITE_ABI_URL,
};

let runtimeConfig: RuntimeConfig = { ...envConfig };

export async function loadRuntimeConfig(): Promise<RuntimeConfig> {
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}runtime-config.json`, { cache: 'no-store' });
    if (response.ok) runtimeConfig = { ...envConfig, ...(await response.json()) };
  } catch {
    // Environment-only configuration is valid on static/IPFS hosts.
  }
  const demoPath = new URLSearchParams(window.location.search).get('demo') === '1' || window.location.pathname.startsWith('/demo');
  if (import.meta.env.PROD && runtimeConfig.mode === 'mock' && !demoPath) {
    throw new Error('E_MOCK_FORBIDDEN: Production runtime-config.json must use mode "viem" (or use the explicit /demo path).');
  }
  if (runtimeConfig.mode === 'viem') {
    if (!runtimeConfig.communityAddress || !isAddress(runtimeConfig.communityAddress) || /^0x0{40}$/i.test(runtimeConfig.communityAddress)) throw new Error('E_NOT_CONFIGURED: A nonzero communityAddress is required');
    if (!runtimeConfig.tokenAddress || !isAddress(runtimeConfig.tokenAddress) || /^0x0{40}$/i.test(runtimeConfig.tokenAddress)) throw new Error('E_NOT_CONFIGURED: A nonzero tokenAddress is required');
    if (runtimeConfig.tokenDecimals !== 18) throw new Error('E_TOKEN_PROFILE: The approved payment profile requires 18 decimals');
    if (runtimeConfig.tokenProfile !== 'DAI_18') throw new Error('E_TOKEN_PROFILE: tokenProfile must be DAI_18');
    if (!runtimeConfig.tokenSymbol) throw new Error('E_TOKEN_PROFILE: tokenSymbol is required');
    if (!runtimeConfig.rpcUrl) throw new Error('E_NOT_CONFIGURED: A configured production rpcUrl is required');
    if (!runtimeConfig.chainId) throw new Error('E_NOT_CONFIGURED: chainId is required');
    if (!runtimeConfig.deploymentBlock || runtimeConfig.deploymentBlock < 1) throw new Error('E_NOT_CONFIGURED: A positive deploymentBlock is required to avoid scanning the entire chain');
    if (!runtimeConfig.logChunkSize || runtimeConfig.logChunkSize < 1 || runtimeConfig.logChunkSize > 50_000) throw new Error('E_NOT_CONFIGURED: logChunkSize must be between 1 and 50000');
  }
  return runtimeConfig;
}

export function getRuntimeConfig() { return runtimeConfig; }
export function isAddress(value: unknown): value is Address {
  return typeof value === 'string' && /^0x[0-9a-fA-F]{40}$/.test(value);
}
export function chainName(chainId: number) {
  return CHAINS[chainId as keyof typeof CHAINS]?.name || `Chain ${chainId}`;
}
