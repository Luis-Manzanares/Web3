import { Session } from './session.model';

export interface SessionNode {
  hash: string;
  session: Session;
  parentHashes: string[];
  signature: string;
  confirmations: number;
  anchoredToBlockchain: boolean;
  timestamp: number;
  isActive: boolean;
}