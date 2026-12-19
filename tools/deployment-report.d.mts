export function buildDeploymentReport(args: {
  config: any; bootstrapConfig: any; plan: any; tokenDecision: any; tokenReceipt: any | null;
  productionRecords: any[]; bootstrapRecords: any[]; tokenDistribution: any[];
  signingMode: string; digest: string; networkGasLimit?: any; explorer?: string; status?: string; root?: string;
}): any;
export function validateDeploymentReport(record: any, options?: { root?: string }): boolean;
export function writeDeploymentReport(file: string, record: any): string;
