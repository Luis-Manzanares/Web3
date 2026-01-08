export interface Session {
  did: string;
  walletAddress: string;
  deviceInfo: string;
  ipAddress?: string;
  timestamp: number;
  action: 'login' | 'logout' | 'refresh';
}