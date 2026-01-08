import { Injectable } from '@angular/core';
import { DAGNode } from '../models/dag-node.model';
import { Transaction } from '../models/transaction.model';
import { LoggingService } from './logging.service'; // <-- IMPORTADO

@Injectable({
  providedIn: 'root'
})
export class DAGService {
  private nodes: Map<string, DAGNode> = new Map();
  private lastAnchorNodeCount: number = 0;

  constructor(
    private loggingService: LoggingService // <-- INYECTADO
  ) {}

  // CALCULAR HASH usando Web Crypto API
  async calculateHash(transaction: Transaction, parentHashes: string[]): Promise<string> {
    const data = JSON.stringify({
      from: transaction.from,
      to: transaction.to,
      amount: transaction.amount,
      token: transaction.token,
      timestamp: transaction.timestamp,
      parents: parentHashes.sort()
    });

    const encoder = new TextEncoder();
    const dataBuffer = encoder.encode(data);
    const hashBuffer = await crypto.subtle.digest('SHA-256', dataBuffer);
    
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    
    return hashHex;
  }

  // CREAR NODO EN EL DAG
  async createNode(
    transaction: Transaction, 
    parentHashes: string[] = [],
    signature: string = 'temp_signature' // Aquí irá tu KyberMLKEM
  ): Promise<DAGNode> {
    
    transaction.timestamp = Date.now();
    const hash = await this.calculateHash(transaction, parentHashes);

    const node: DAGNode = {
      hash,
      transaction,
      parentHashes,
      signature,
      confirmations: 0,
      anchoredToBlockchain: false,
      timestamp: transaction.timestamp
    };

    // Validar que los padres existen
    for (let parentHash of parentHashes) {
      if (!this.nodes.has(parentHash)) {
        // Tu lógica original de lanzar el error es correcta.
        // El componente que llame a createNode debe usar try/catch
        // y llamar a loggingService.logError() desde allí.
        throw new Error(`Parent node ${parentHash.substring(0, 10)}... not found`);
      }
    }

    // Guardar nodo
    this.nodes.set(hash, node);

    // Incrementar confirmaciones de los padres
    parentHashes.forEach(parentHash => {
      const parent = this.nodes.get(parentHash);
      if (parent) {
        parent.confirmations++;
      }
    });

    console.log(`✅ DAG Node created: ${hash.substring(0, 16)}... | Confirmations on parents updated`);
    return node;
  }

  // ENCONTRAR TIPS (nodos sin hijos)
  findTips(): string[] {
    const allHashes = Array.from(this.nodes.keys());
    const hashesWithChildren = new Set<string>();

    this.nodes.forEach(node => {
      node.parentHashes.forEach(parentHash => {
        hashesWithChildren.add(parentHash);
      });
    });

    const tips = allHashes.filter(hash => !hashesWithChildren.has(hash));
    return tips;
  }

  // SELECCIONAR 2 TIPS PARA NUEVO NODO
  selectTips(): string[] {
    const tips = this.findTips();
    
    if (tips.length === 0) return [];
    if (tips.length === 1) return [tips[0]];
    
    // Seleccionar 2 aleatoriamente
    const shuffled = tips.sort(() => 0.5 - Math.random());
    return shuffled.slice(0, 2);
  }

  // CALCULAR MERKLE ROOT (para anclar en Ethereum)
  async calculateMerkleRoot(): Promise<string> {
    const hashes = Array.from(this.nodes.keys()).sort();
    const combined = hashes.join('');
    
    const encoder = new TextEncoder();
    const dataBuffer = encoder.encode(combined);
    const hashBuffer = await crypto.subtle.digest('SHA-256', dataBuffer);
    
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  }

  // VERIFICAR SI NECESITA ANCLAJE
  needsAnchoring(): boolean {
    const unanchored = this.getUnanchoredNodes();
    return unanchored.length >= 10; // Anclar cada 10 transacciones
  }

  // OBTENER NODOS NO ANCLADOS
  getUnanchoredNodes(): DAGNode[] {
    return Array.from(this.nodes.values()).filter(n => !n.anchoredToBlockchain);
  }

  // MARCAR NODOS COMO ANCLADOS
  markNodesAsAnchored(): void {
    this.nodes.forEach(node => {
      node.anchoredToBlockchain = true;
    });
    this.lastAnchorNodeCount = this.nodes.size;
    console.log(`⚓ ${this.nodes.size} nodes marked as anchored to blockchain`);
  }

  // OBTENER ESTADÍSTICAS DEL DAG
  getStats() {
    const allNodes = Array.from(this.nodes.values());
    return {
      totalNodes: allNodes.length,
      anchoredNodes: allNodes.filter(n => n.anchoredToBlockchain).length,
      unanchoredNodes: allNodes.filter(n => !n.anchoredToBlockchain).length,
      tips: this.findTips().length
    };
  }

  // OBTENER TODOS LOS NODOS
  getAllNodes(): DAGNode[] {
    return Array.from(this.nodes.values());
  }

  // LIMPIAR DAG
  clear(): void {
    this.nodes.clear();
    this.lastAnchorNodeCount = 0;
  }
}