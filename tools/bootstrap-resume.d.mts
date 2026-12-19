export function resumeBootstrap(args: {
  record: any; config: any; account: any; publicClient: any; wallet: any; gasCap?: bigint;
}): Promise<{ status: string; chainId: number; communityAddress: string; digest: string; receipts: any[]; finalStatus: any }>;
