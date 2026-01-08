import { Component, ChangeDetectorRef, OnInit, OnDestroy } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { WalletService } from '../../services/wallet.service';
import { DAGService } from '../../services/dag.service';
import { SearchIndexerService } from '../../services/search-indexer.service';

@Component({
  selector: 'app-transfer',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './transfer.html',
  styleUrls: ['./transfer.scss'],
  providers: [DatePipe]
})
export class TransferComponent implements OnInit, OnDestroy {
  // Formulario
  public toAddress: string = '';
  public amount: number | null = null;
  public selectedToken: string = 'ETH';
  public errorMessage: string = '';
  public successMessage: string = '';
  public transferHistory: any[] = [];
  public isProcessing: boolean = false;

  // Tokens disponibles
  public tokens = ['ETH', 'DAI', 'USDC'];

  // Cuenta y balance
  public account: string = '';
  public balance: string = '0.00';
  public isLoggedIn: boolean = false;

  // DAG Stats
  public dagStats: any = { totalNodes: 0, anchoredNodes: 0, unanchoredNodes: 0, tips: 0 };

  private subscriptions: Subscription[] = [];

  constructor(
    private datePipe: DatePipe,
    private cdr: ChangeDetectorRef,
    private walletService: WalletService,
    private dagService: DAGService,
    private router: Router,
    private searchIndexer: SearchIndexerService,
  ) {}

  async ngOnInit() {
    if (!this.walletService.isLoggedIn()) {
      this.router.navigate(['/login']);
      return;
    }

    const accountSub = this.walletService.account$.subscribe(account => {
      this.account = account;
      this.cdr.detectChanges();
    });

    const loginSub = this.walletService.isLoggedIn$.subscribe(isLoggedIn => {
      this.isLoggedIn = isLoggedIn;
      if (!isLoggedIn) this.router.navigate(['/login']);
      this.cdr.detectChanges();
    });

    this.subscriptions.push(accountSub, loginSub);

    await this.updateBalance();
    this.updateDAGStats();
  }

  ngOnDestroy() {
    this.subscriptions.forEach(sub => sub.unsubscribe());
  }




  
  async sendTransaction(form: NgForm) {
    if (!form.valid || this.isProcessing) return;

    this.isProcessing = true;
    this.errorMessage = '';
    this.successMessage = '';

    const tx = {
      to: this.toAddress,
      amount: this.amount,
      token: this.selectedToken,
      timestamp: new Date(),
      status: 'Pending',
      txHash: '',
      dagNode: ''
    };
    this.transferHistory.unshift(tx);

    try {
      // CREAR NODO EN EL DAG (LAYER 2)
      const parentHashes = this.dagService.selectTips();
      
      const dagNode = await this.dagService.createNode({
        from: this.account,
        to: this.toAddress,
        amount: this.amount!,
        token: this.selectedToken,
        timestamp: Date.now()
      }, parentHashes);

      this.transferHistory[0].dagNode = dagNode.hash.substring(0, 16) + '...';
      this.transferHistory[0].status = 'In DAG (Layer 2)';
      this.updateDAGStats();

      // VERIFICAR SI NECESITA ANCLAJE A ETHEREUM
      if (this.dagService.needsAnchoring()) {
        await this.anchorToEthereum();
        this.transferHistory[0].status = 'Anchored to Blockchain';
        await this.updateBalance();
      } else {
        this.transferHistory[0].status = 'Completed (Layer 2)';
      }

      this.successMessage = `✅ Transaction added to DAG! ${this.dagService.getStats().unanchoredNodes} unanchored txs`;

      setTimeout(() => {
        this.searchIndexer.indexDAGs();
        console.log('🔍 Index updated with new transaction');
      }, 500);

      // Reset del formulario
      form.resetForm({ selectedToken: this.selectedToken });
      this.toAddress = '';
      this.amount = null;

      setTimeout(() => {
        this.successMessage = '';
        this.cdr.detectChanges();
      }, 5000);

    } catch (error: any) {
      console.error('Transaction error:', error);
      this.transferHistory[0].status = 'Failed';
      this.errorMessage = error.message || 'Transaction failed';
    } finally {
      this.isProcessing = false;
      this.cdr.detectChanges();
    }
  }
//TERMINA SENDTRASACTION



  async anchorToEthereum() {
    try {
      console.log('🔗 Anchoring DAG to Ethereum...');

      const merkleRoot = await this.dagService.calculateMerkleRoot();
      const stats = this.dagService.getStats();

      // Enviar transacción a Ethereum con fee simbólico
      const receipt = await this.walletService.sendTransaction(
        this.account,
        0.0001
      );

      this.dagService.markNodesAsAnchored();
      
      console.log(`⚓ DAG anchored! TX: ${receipt.transactionHash}`);
      console.log(`   Nodes anchored: ${stats.unanchoredNodes}`);
      console.log(`   Merkle Root: ${merkleRoot.substring(0, 20)}...`);

      this.updateDAGStats();

    } catch (error) {
      console.error('Anchor error:', error);
    }
  }

  async updateBalance() {
    try {
      this.balance = await this.walletService.getBalance();
      this.cdr.detectChanges();
    } catch (err) {
      console.error('Error updating balance:', err);
    }
  }

  updateDAGStats() {
    this.dagStats = this.dagService.getStats();
  }

  goToSearch() {
   this.router.navigate(['/search']);
  }

  logout() {
    this.walletService.logout();
    this.router.navigate(['/login']);
  }

  private generateRandomHash(): string {
    const array = new Uint8Array(32);
    crypto.getRandomValues(array);
    return Array.from(array, byte => byte.toString(16).padStart(2, '0')).join('');
  }

  formatDate(date: Date) {
    return this.datePipe.transform(date, 'short');
  }
}