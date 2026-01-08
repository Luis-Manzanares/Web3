import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import Web3 from 'web3';
import { HttpClient } from '@angular/common/http';
import { LoggingService } from './logging.service'; // <-- IMPORTADO

interface LoginResponse {
  vcJwt: string;
  user: {
    walletId: string;
    role: string;
    blockchain: string;
  };
  kyber: {
    algorithm: string;
    sharedSecretVerification: string;
    postQuantumSecure: boolean;
  };
}

@Injectable({
  providedIn: 'root'
})
export class WalletService {
  private accountSubject = new BehaviorSubject<string>('');
  private privateKeySubject = new BehaviorSubject<string>('');
  private vcJwtSubject = new BehaviorSubject<string>('');
  private isLoggedInSubject = new BehaviorSubject<boolean>(false);
  
  public account$ = this.accountSubject.asObservable();
  public isLoggedIn$ = this.isLoggedInSubject.asObservable();
  
  public web3!: Web3;
  private backendUrl = 'http://localhost:3000';

  constructor(
    private http: HttpClient,
    private loggingService: LoggingService // <-- INYECTADO
  ) {
    this.initWeb3();
  }

  private initWeb3() {
    this.web3 = new Web3('http://127.0.0.1:7545');
  }

  // Registro de nuevo usuario
  async register(walletId: string, privateKey: string): Promise<any> {
    try {
      return await this.http.post(`${this.backendUrl}/register`, {
        walletId,
        privateKey,
        role: 'user'
      }).toPromise();
    } catch (error) {
      console.error('Register error:', error);
      this.loggingService.logError(error, 'WalletService.register', walletId);
      throw error;
    }
  }

  // Login usando el backend con ML-KEM
  async loginWithBackend(walletId: string, privateKey: string, kyberCiphertext: number[]): Promise<LoginResponse> {
    try {
      const response = await this.http.post<LoginResponse>(`${this.backendUrl}/login`, {
        walletId,
        privateKey,
        kyberCiphertext
      }).toPromise();

      if (response) {
        this.setAccount(walletId, privateKey, response.vcJwt);
        return response;
      }
      
      throw new Error('No response from backend');
    } catch (error) {
      console.error('Login error:', error);
      // --- REGISTRAR ERROR ---
      this.loggingService.logError(error, 'WalletService.loginWithBackend', walletId);
      throw error;
    }
  }

  // Establecer cuenta después del login
  private setAccount(account: string, privateKey: string, vcJwt: string) {
    this.accountSubject.next(account);
    this.privateKeySubject.next(privateKey);
    this.vcJwtSubject.next(vcJwt);
    this.isLoggedInSubject.next(true);
    
    // Agregar cuenta al wallet de web3 para transacciones
    if (privateKey) {
      this.web3.eth.accounts.wallet.clear();
      this.web3.eth.accounts.wallet.add(privateKey);
    }
  }

  // Obtener cuenta actual
  getAccount(): string {
    return this.accountSubject.value;
  }

  // Obtener private key
  getPrivateKey(): string {
    return this.privateKeySubject.value;
  }

  // Obtener JWT
  getVcJwt(): string {
    return this.vcJwtSubject.value;
  }

  // Verificar si está logueado
  isLoggedIn(): boolean {
    return this.isLoggedInSubject.value;
  }

  // Obtener balance de ETH
  async getBalance(): Promise<string> {
    const account = this.getAccount();
    if (!account || !this.web3) {
      return '0.00';
    }

    try {
      const bal = await this.web3.eth.getBalance(account);
      const balanceInEther = this.web3.utils.fromWei(bal, 'ether');
      return parseFloat(balanceInEther).toFixed(4);
    } catch (err) {
      console.error('Error getting balance:', err);
      // --- REGISTRAR ERROR ---
      this.loggingService.logError(err, 'WalletService.getBalance', account);
      return '0.00';
    }
  }

  // Enviar transacción de ETH
  async sendTransaction(to: string, amount: number): Promise<any> {
    const from = this.getAccount();
    
    if (!from || !this.web3) {
      throw new Error('Not logged in');
    }

    try {
      // Obtener gas price
      let gasPrice;
      try {
        gasPrice = await this.web3.eth.getGasPrice();
      } catch (err) {
        gasPrice = '20000000000'; // 20 Gwei por defecto
      }

      // Enviar transacción
      const receipt = await this.web3.eth.sendTransaction({
        from: from,
        to: to,
        value: this.web3.utils.toWei(amount.toString(), 'ether'),
        gas: 21000,
        gasPrice: gasPrice
      });

      return receipt;
    } catch (error) {
      console.error('Transaction error:', error);
      // --- REGISTRAR ERROR ---
      this.loggingService.logError(error, 'WalletService.sendTransaction', from);
      throw error;
    }
  }

  // Logout
  logout() {
    this.accountSubject.next('');
    this.privateKeySubject.next('');
    this.vcJwtSubject.next('');
    this.isLoggedInSubject.next(false);
    this.web3.eth.accounts.wallet.clear();
  }
}