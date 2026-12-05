import type { LedgerState, Transfer } from "./types";

export function emptyLedger(): LedgerState {
  return { balances: {}, totalSupply: 0n };
}

export function credit(ledger: LedgerState, account: string, amount: bigint): LedgerState {
  if (amount < 0n) throw new Error("Cannot credit a negative amount.");
  return {
    balances: { ...ledger.balances, [account]: (ledger.balances[account] ?? 0n) + amount },
    totalSupply: ledger.totalSupply + amount,
  };
}

export function transfer(ledger: LedgerState, movement: Transfer): LedgerState {
  const { from, to, amount } = movement;
  if (amount < 0n) throw new Error("Cannot transfer a negative amount.");
  if (amount === 0n) return ledger;
  const available = ledger.balances[from] ?? 0n;
  if (available < amount) throw new Error(`Insufficient funds in ${from}: ${available} < ${amount}.`);
  const balances = { ...ledger.balances, [from]: available - amount };
  balances[to] = (balances[to] ?? 0n) + amount;
  return { ...ledger, balances };
}

export function applyTransfers(ledger: LedgerState, transfers: Transfer[]): LedgerState {
  return transfers.reduce(transfer, ledger);
}

export function balance(ledger: LedgerState, account: string): bigint {
  return ledger.balances[account] ?? 0n;
}

export function assertConservation(ledger: LedgerState): void {
  const total = Object.values(ledger.balances).reduce((sum, value) => sum + value, 0n);
  if (total !== ledger.totalSupply) throw new Error(`Conservation violated: ${total} != ${ledger.totalSupply}`);
}
