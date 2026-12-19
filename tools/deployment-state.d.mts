export function createDeploymentState(args: {
  config: any; bootstrapConfig: any; plan: any; digest: string; chainId: number;
  genesisHash: string; tokenReceipt: any | null; productionRecords: any[];
}): any;
export function saveDeploymentState(file: string, state: any): string;
export function loadDeploymentState(file: string): any;
export function validateDeploymentState(state: any): boolean;
export function prepareDeploymentTransaction(args: {
  publicClient: any; from: string; address: string; abi: any; functionName: string; args: any[];
  gasCap: bigint; label: string; kind: 'production' | 'bootstrap' | 'token'; recordedFunction?: string;
  pageIndex?: number; recipient?: string; deploy?: boolean; bytecode?: string;
  production?: 'token' | 'plan'; rowIndex?: number; receiptKind?: 'create' | 'factoryCreate';
}): Promise<any>;
export function applyDeploymentReceipt(state: any, entry: any, row: any): void;
export function executeDeploymentSubmission(args: {
  state: any; stateFile?: string; publicClient: any; wallet: any; entry: any;
  request?: any; persist?: () => void;
}): Promise<any>;
export function resumeDeploymentFromState(args: {
  stateFile: string; config?: any; account: any; publicClient: any; wallet: any;
  gasCap?: bigint; tokenArtifact: any; factoryArtifact?: any; tandaPayAbi: any; root?: string; genesisHash?: string;
}): Promise<{ state: any; result: any }>;
