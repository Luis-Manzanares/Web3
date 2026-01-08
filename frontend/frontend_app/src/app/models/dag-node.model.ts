import { Transaction } from './transaction.model';

export interface DAGNode {
  hash: string;
  transaction: Transaction;
  parentHashes: string[];
  signature: string;
  confirmations: number;
  anchoredToBlockchain: boolean;
  timestamp: number;
}