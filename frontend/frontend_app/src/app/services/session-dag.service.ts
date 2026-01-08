import { Injectable } from '@angular/core';
import { SessionNode } from '../models/session-node.model';
import { Session } from '../models/session.model';
import { LoggingService } from './logging.service'; // <-- IMPORTADO

@Injectable({
  providedIn: 'root'
})
export class SessionDAGService {
  private nodes: Map<string, SessionNode> = new Map();
  private currentSessionHash: string | null = null;

  constructor(
    private loggingService: LoggingService // <-- INYECTADO
  ) {
    this.loadFromStorage();
  }

  async calculateHash(session: Session, parentHashes: string[]): Promise<string> {
    const data = JSON.stringify({
      did: session.did,
      walletAddress: session.walletAddress,
      deviceInfo: session.deviceInfo,
      timestamp: session.timestamp,
      action: session.action,
      parents: parentHashes.sort()
    });

    const encoder = new TextEncoder();
    const dataBuffer = encoder.encode(data);
    const hashBuffer = await crypto.subtle.digest('SHA-256', dataBuffer);
    
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    
    return hashHex;
  }

  async createSessionNode(
    session: Session,
    parentHashes: string[] = [],
    signature: string = 'temp_signature'
  ): Promise<SessionNode> {
    
    session.timestamp = Date.now();
    const hash = await this.calculateHash(session, parentHashes);

    const node: SessionNode = {
      hash,
      session,
      parentHashes,
      signature,
      confirmations: 0,
      anchoredToBlockchain: false,
      timestamp: session.timestamp,
      isActive: session.action === 'login'
    };

    for (let parentHash of parentHashes) {
      if (!this.nodes.has(parentHash)) {
        console.warn(`Parent node ${parentHash.substring(0, 10)}... not found`);
      }
    }

    this.nodes.set(hash, node);

    parentHashes.forEach(parentHash => {
      const parent = this.nodes.get(parentHash);
      if (parent) {
        parent.confirmations++;
        if (session.action === 'login') {
          parent.isActive = false;
        }
      }
    });

    if (session.action === 'login') {
      this.currentSessionHash = hash;
    }

    this.saveToStorage();

    console.log(`✅ Session Node created: ${hash.substring(0, 16)}... | Action: ${session.action}`);
    return node;
  }

  findTips(): string[] {
    const allHashes = Array.from(this.nodes.keys());
    const hashesWithChildren = new Set<string>();

    this.nodes.forEach(node => {
      node.parentHashes.forEach(parentHash => {
        hashesWithChildren.add(parentHash);
      });
    });

    return allHashes.filter(hash => !hashesWithChildren.has(hash));
  }

  selectTips(): string[] {
    const tips = this.findTips();
    
    if (tips.length === 0) return [];
    if (tips.length === 1) return [tips[0]];
    
    const shuffled = tips.sort(() => 0.5 - Math.random());
    return shuffled.slice(0, 2);
  }

  getCurrentSession(): SessionNode | null {
    if (!this.currentSessionHash) return null;
    return this.nodes.get(this.currentSessionHash) || null;
  }

  getSessionHistory(walletAddress: string): SessionNode[] {
    return Array.from(this.nodes.values())
      .filter(node => node.session.walletAddress === walletAddress)
      .sort((a, b) => b.timestamp - a.timestamp);
  }

  async calculateMerkleRoot(): Promise<string> {
    const hashes = Array.from(this.nodes.keys()).sort();
    const combined = hashes.join('');
    
    const encoder = new TextEncoder();
    const dataBuffer = encoder.encode(combined);
    const hashBuffer = await crypto.subtle.digest('SHA-256', dataBuffer);
    
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  needsAnchoring(): boolean {
    const unanchored = Array.from(this.nodes.values()).filter(n => !n.anchoredToBlockchain);
    return unanchored.length >= 5;
  }

  getUnanchoredNodes(): SessionNode[] {
    return Array.from(this.nodes.values()).filter(n => !n.anchoredToBlockchain);
  }

  markNodesAsAnchored(): void {
    this.nodes.forEach(node => {
      node.anchoredToBlockchain = true;
    });
    this.saveToStorage();
    console.log(`⚓ ${this.nodes.size} session nodes marked as anchored`);
  }

  getStats() {
    const allNodes = Array.from(this.nodes.values());
    return {
      totalSessions: allNodes.length,
      activeSessions: allNodes.filter(n => n.isActive).length,
      anchoredSessions: allNodes.filter(n => n.anchoredToBlockchain).length,
      unanchoredSessions: allNodes.filter(n => !n.anchoredToBlockchain).length,
      tips: this.findTips().length
    };
  }

  getAllNodes(): SessionNode[] {
    return Array.from(this.nodes.values());
  }

  private saveToStorage(): void {
    try {
      const data = {
        nodes: Array.from(this.nodes.entries()),
        currentSessionHash: this.currentSessionHash
      };
      sessionStorage.setItem('session_dag', JSON.stringify(data));
    } catch (error) {
      console.error('Error saving session DAG to storage:', error);
      // --- REGISTRAR ERROR ---
      this.loggingService.logError(error, 'SessionDAGService.saveToStorage');
    }
  }

  private loadFromStorage(): void {
    try {
      const stored = sessionStorage.getItem('session_dag');
      if (stored) {
        const data = JSON.parse(stored);
        this.nodes = new Map(data.nodes);
        this.currentSessionHash = data.currentSessionHash;
        console.log(`📂 Loaded ${this.nodes.size} session nodes from storage`);
      }
    } catch (error) {
      console.error('Error loading session DAG from storage:', error);
      // --- REGISTRAR ERROR ---
      this.loggingService.logError(error, 'SessionDAGService.loadFromStorage');
    }
  }

  clear(): void {
    this.nodes.clear();
    this.currentSessionHash = null;
    sessionStorage.removeItem('session_dag');
  }
}