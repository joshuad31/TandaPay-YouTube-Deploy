export function validateDeploymentConfig(config: any): boolean;
export function validateDefault44Diagnostic(config: any, deployed?: { coverageRequirement?: any; originalPremium?: any; savingsTarget?: any; firstInitPayment?: any }): boolean;
export function runDeploymentWorkflow(args: {
  root: string; config: any; bootstrapConfig: any; deployer: string;
  publicClient: any; wallet: any; tokenArtifact: any; factoryArtifact: any;
  tandaPayAbi: any; gasCap?: bigint; stateFile?: string; genesisHash?: string;
}): Promise<{ plan: any; tokenDecision: any; tokenReceipt: any | null; productionRecords: any[]; bootstrapRecords: any[]; tokenDistribution: any[]; setupReceipts: any[]; receipts: any[]; digest: string; state: any }>;
