export interface Transaction {
  from: string;
  to: string;
  amount: number;
  token: string;
  timestamp: number;
}