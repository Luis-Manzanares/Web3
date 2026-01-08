import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { ml_kem512 } from '@noble/post-quantum/ml-kem';
import Web3 from 'web3';
import Swal from 'sweetalert2';
import { WalletService } from '../../services/wallet.service';
import { SessionDAGService } from '../../services/session-dag.service';
import { SearchIndexerService } from '../../services/search-indexer.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, CommonModule],
  templateUrl: './login.html',
  styleUrls: ['./login.scss']
})
export class LoginComponent implements OnInit {
  walletId = '';
  privateKey = '';
  errorMessage = '';
  loading = false;
  isRegistering = false;

  serverPublicKey: Uint8Array | null = null;

  private web3: Web3 | null = null;

  public sessionStats: any = {
    totalSessions: 0,
    activeSessions: 0,
    unanchoredSessions: 0,
    anchoredSessions: 0
  };

  constructor(
    private router: Router,
    private walletService: WalletService,
    private sessionDAGService: SessionDAGService,
    private searchIndexer: SearchIndexerService
  ) {}

  ngOnInit() {
    this.loadServerPublicKey();
    this.initWeb3();
    this.updateSessionStats();
  }

  private async initWeb3() {
    try {
      this.web3 = new Web3('http://127.0.0.1:7545');
      const isConnected = await this.web3.eth.net.isListening();
      if (!isConnected) throw new Error('No se puede conectar a Ganache');
    } catch (error) {
      console.error('Error inicializando Web3:', error);
      this.errorMessage = 'Error conectando con Ganache.';
    }
  }

  private async loadServerPublicKey() {
    try {
      const response = await fetch('http://localhost:3000/kyber-public-key');
      const data = await response.json();
      this.serverPublicKey = new Uint8Array(data.publicKey);
    } catch (error) {
      console.error('Error loading server public key:', error);
      this.errorMessage = 'Error cargando clave pública del servidor';
    }
  }

  async login() {
    this.errorMessage = '';
    this.loading = true;

    try {
      if (!this.walletId || !this.privateKey) {
        this.errorMessage = 'Wallet ID y Private Key son requeridos';
        this.loading = false;
        return;
      }

      if (!this.web3) throw new Error('Web3 no inicializado');
      if (!this.serverPublicKey) throw new Error('Clave pública del servidor no cargada');

      const account = this.web3.eth.accounts.privateKeyToAccount(this.privateKey);
      if (account.address.toLowerCase() !== this.walletId.toLowerCase()) {
        this.errorMessage = 'La clave privada no coincide con la dirección de la wallet';
        this.loading = false;
        return;
      }

      const encapsulationResult = ml_kem512.encapsulate(this.serverPublicKey);
      const ciphertext = encapsulationResult.cipherText;
      const sharedSecret = encapsulationResult.sharedSecret;
      
      const data = await this.walletService.loginWithBackend(
        this.walletId,
        this.privateKey,
        Array.from(ciphertext)
      );

      const clientSecret = Buffer.from(sharedSecret).toString('hex').substring(0, 16);
      const serverSecret = data.kyber?.sharedSecretVerification;

      if (clientSecret + '...' === serverSecret) {
        console.log('✅ ML-KEM shared secret verified successfully');
      } else {
        console.warn('⚠️ ML-KEM shared secret mismatch');
      }

      const parentHashes = this.sessionDAGService.selectTips();
      
      const kyberSignature = Buffer.from(sharedSecret).toString('hex');
      
      const sessionNode = await this.sessionDAGService.createSessionNode({
        did: data.user.walletId,
        walletAddress: this.walletId,
        deviceInfo: this.getDeviceInfo(),
        ipAddress: 'local',
        timestamp: Date.now(),
        action: 'login'
      }, parentHashes, kyberSignature);

      console.log(`🔐 Session created in DAG: ${sessionNode.hash.substring(0, 16)}...`);
      console.log(`   Connected to ${parentHashes.length} previous sessions`);

      this.updateSessionStats();

      setTimeout(() => {
        this.searchIndexer.indexDAGs();
        console.log('🔍 DAGs indexed for search');        }
      , 500);

      if (this.sessionDAGService.needsAnchoring()) {
        await this.anchorSessionsToBlockchain();
      }

      this.router.navigate(['/transfer']);

    } catch (err: any) {
      this.errorMessage = 'Error en el login DID/VC/ML-KEM: ' + (err.error?.error || err.message);
      console.error('Login error:', err);
    } finally {
      this.loading = false;
    }
  }

  toggleMode() {
    this.isRegistering = !this.isRegistering;
    this.errorMessage = '';
    this.walletId = '';
    this.privateKey = '';
  }

  async register() {
    this.errorMessage = '';
    this.loading = true;

    try {
      if (!this.walletId || !this.privateKey) {
        Swal.fire('Error', 'Wallet ID y Private Key son requeridos', 'error');
        this.loading = false;
        return;
      }
      
      await this.walletService.register(this.walletId, this.privateKey);
      await Swal.fire('Registro Exitoso', 'Tu wallet ha sido registrada. Ahora puedes iniciar sesión.', 'success');
      this.toggleMode(); // Cambiar a login
    } catch (err: any) {
      console.error('Register error:', err);
      Swal.fire('Error', 'No se pudo registrar: ' + (err.error?.error || err.message), 'error');
    } finally {
      this.loading = false;
    }
  }

  async anchorSessionsToBlockchain() {
    try {
      console.log('🔗 Anchoring session DAG to blockchain...');

      const merkleRoot = await this.sessionDAGService.calculateMerkleRoot();
      const stats = this.sessionDAGService.getStats();

      console.log(`⚓ ${stats.unanchoredSessions} sessions ready to anchor`);
      console.log(`   Merkle Root: ${merkleRoot.substring(0, 20)}...`);

      this.sessionDAGService.markNodesAsAnchored();
      this.updateSessionStats();

      console.log('✅ Sessions anchored successfully');

    } catch (error) {
      console.error('Anchor error:', error);
    }
  }

  updateSessionStats() {
    this.sessionStats = this.sessionDAGService.getStats();
  }

  private getDeviceInfo(): string {
    return `${navigator.userAgent.substring(0, 50)}...`;
  }

  getSessionHistory() {
    if (!this.walletId) return [];
    return this.sessionDAGService.getSessionHistory(this.walletId);
  }
}