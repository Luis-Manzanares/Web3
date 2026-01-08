// src/app/services/search-indexer.service.ts
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { DAGService } from './dag.service';
import { SessionDAGService } from './session-dag.service';
import { LoggingService } from './logging.service';

export interface SearchResult {
  id: string;
  type: 'transaction' | 'session' | 'wallet' | 'educational' | string;
  content: string;
  similarity: number;
  metadata: any;
  path?: string[];
  depth?: number;
  graphName?: string;
  nodeName?: string;
  nodeNomenclature?: string;
  location?: any;
}

interface DAGGraphData {
  graphs: DAGGraph[];
  indexMetadata: any;
}

interface DAGGraph {
  graphId: string;
  graphName: string;
  description: string;
  keywords: string[];
  nodes: DAGNodeData[];
}

interface DAGNodeData {
  nodeId: string;
  nodeName: string;
  nodeNomenclature: string;
  nodeType: string;
  content: string;
  keywords: string[];
  location: {
    graphPath: string;
    depth: number;
    position: string;
  };
  metadata: any;
  parentNodes: string[];
  childNodes: string[];
  isFinalNode: boolean;
  finalNodeName?: string;
}

@Injectable({
  providedIn: 'root'
})
export class SearchIndexerService {
  private invertedIndex = new Map<string, Set<string>>();
  private documents = new Map<string, any>();
  private jsonGraphs: DAGGraph[] = [];

  private stopwords = new Set([
    'el', 'la', 'de', 'que', 'y', 'a', 'en', 'un', 'ser', 'se', 'no', 'haber',
    'por', 'con', 'su', 'para', 'como', 'estar', 'tener', 'le', 'lo', 'todo',
    'pero', 'más', 'hacer', 'o', 'poder', 'decir', 'este', 'ir', 'otro', 'ese',
    'si', 'me', 'ya', 'ver', 'porque', 'dar', 'cuando', 'él', 'muy', 'sin',
    'vez', 'mucho', 'saber', 'qué', 'sobre', 'mi', 'alguno', 'mismo', 'yo',
    'también', 'hasta', 'año', 'dos', 'querer', 'entre', 'así', 'primero',
    'desde', 'grande', 'eso', 'ni', 'nos', 'llegar', 'pasar', 'tiempo', 'ella'
  ]);

  constructor(
    private dagService: DAGService,
    private sessionDAGService: SessionDAGService,
    private http: HttpClient,
    private loggingService: LoggingService
  ) {}

  public async loadJSONGraphs(): Promise<void> {
    try {
      console.log('📂 Cargando dag-data.json...');
      const data = await firstValueFrom(this.http.get<DAGGraphData>('assets/dag-data.json'));
      console.log('📦 Datos recibidos:', data);
      
      if (data && data.graphs) {
        this.jsonGraphs = data.graphs;
        const totalNodes = data.graphs.reduce((sum, g) => sum + g.nodes.length, 0);
        console.log(`✅ Cargados ${this.jsonGraphs.length} grafos con ${totalNodes} nodos`);
      } else {
        console.warn('⚠️ JSON vacío o sin grafos');
        this.jsonGraphs = [];
      }
    } catch (error) {
      console.error('❌ Error cargando JSON:', error);
      console.error('Verifica que src/assets/dag-data.json existe');
      this.loggingService.logError(error, 'SearchIndexerService.loadJSONGraphs');
      this.jsonGraphs = [];
    }
  }

  private normalize(text: string): string {
    return text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  private stem(word: string): string {
    const suffixes = [
      'amiento', 'imiento', 'acion', 'ucion', 'encia', 'anza', 'ador', 'ante',
      'eria', 'ismo', 'ista', 'idad', 'able', 'ible', 'mente', 'oso', 'ivo',
      'ada', 'ado', 'ida', 'ido', 'ando', 'iendo', 'eron', 'aron', 'ieron',
      'es', 'os', 'as', 'ar', 'er', 'ir'
    ];

    for (const suffix of suffixes) {
      if (word.endsWith(suffix) && word.length > suffix.length + 3) {
        return word.slice(0, -suffix.length);
      }
    }
    return word;
  }

  private lemmatize(word: string): string {
    const lemmas: Record<string, string> = {
      tokens: 'token', transferencias: 'transferencia', transferir: 'transferencia',
      enviar: 'envio', enviado: 'envio', enviando: 'envio',
      wallets: 'wallet', billeteras: 'wallet', billetera: 'wallet',
      cuentas: 'cuenta', saldos: 'saldo', balances: 'saldo',
      transacciones: 'transaccion', transacción: 'transaccion',
      bloques: 'bloque', blockchain: 'blockchain', cadena: 'blockchain',
      contratos: 'contrato', inteligentes: 'inteligente', smart: 'contrato',
      ethereum: 'eth', ether: 'eth', ethers: 'eth',
      ganache: 'ganache', web3: 'web3',
      dapps: 'dapp', aplicaciones: 'aplicacion', descentralizadas: 'descentralizado',
      sesiones: 'sesion', logins: 'login', autenticaciones: 'autenticacion',
      nodos: 'nodo', grafos: 'grafo', tips: 'tip', padres: 'padre',
      hijos: 'hijo', ancestros: 'ancestro', descendientes: 'descendiente',
      anclados: 'anclado', anclaje: 'anclado', confirmaciones: 'confirmacion',
      usuarios: 'usuario', admins: 'admin', administradores: 'admin',
      dag: 'dag', aciclico: 'aciclico', dirigido: 'dirigido',
      escalabilidad: 'escalabilidad', velocidad: 'velocidad',
      seguridad: 'seguro', seguras: 'seguro', segura: 'seguro',
      criptografia: 'criptografia',
      como: 'como', que: 'que', cual: 'cual', donde: 'donde',
      realizar: 'realizar', hacer: 'hacer', crear: 'crear',
      funciona: 'funcionar', funcionar: 'funcionar',
      usa: 'usar', usar: 'usar', utilizar: 'usar',
      genesis: 'genesis', inicial: 'inicial', origen: 'origen',
      dai: 'dai', usdc: 'usdc', stablecoin: 'stablecoin',
      retiro: 'retiro', ahorro: 'ahorro', consolidacion: 'consolidacion',
      introduccion: 'introduccion', concepto: 'concepto', definicion: 'definicion',
      ventajas: 'ventaja', casos: 'caso', implementacion: 'implementacion'
    };

    const stemmed = this.stem(word);
    return lemmas[word] || lemmas[stemmed] || stemmed;
  }

  private levenshteinDistance(a: string, b: string): number {
    const matrix: number[][] = Array.from({ length: b.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= a.length; j++) matrix[0][j] = j;

    for (let i = 1; i <= b.length; i++) {
      for (let j = 1; j <= a.length; j++) {
        const cost = a[j - 1] === b[i - 1] ? 0 : 1;
        matrix[i][j] = Math.min(
          matrix[i - 1][j] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j - 1] + cost
        );
      }
    }
    return matrix[b.length][a.length];
  }

  private fuzzyMatch(a: string, b: string, threshold = 0.75): number {
    const dist = this.levenshteinDistance(a, b);
    const maxLen = Math.max(a.length, b.length);
    const similarity = 1 - dist / maxLen;
    return similarity >= threshold ? similarity * 100 : 0;
  }

  private tokenize(text: string): string[] {
    return this.normalize(text)
      .split(/\s+/)
      .filter(w => w.length > 2 && !this.stopwords.has(w))
      .map(w => this.lemmatize(w))
      .filter(w => w.length > 1);
  }

  public async indexDAGs(): Promise<void> {
    console.log('🔍 Iniciando indexación completa...');
    this.invertedIndex.clear();
    this.documents.clear();

    // 1. INDEXAR GRAFOS JSON
    console.log(`📚 Indexando ${this.jsonGraphs.length} grafos JSON...`);
    this.jsonGraphs.forEach(graph => {
      const graphContent = `
        ${graph.graphName}
        ${graph.description}
        ${graph.keywords.join(' ')}
      `;

      graph.nodes.forEach(node => {
        const content = `
          Grafo: ${graph.graphName}
          Pregunta: ${graph.graphName}
          Nodo: ${node.nodeName}
          Nomenclatura: ${node.nodeNomenclature}
          Ubicacion: ${node.location.graphPath}
          Posicion: ${node.location.position}
          Profundidad: ${node.location.depth}
          Contenido: ${node.content}
          Keywords: ${node.keywords.join(' ')}
          ${node.isFinalNode ? 'Nodo Final: ' + node.finalNodeName : ''}
          ${graphContent}
        `;

        const doc = {
          id: node.nodeId,
          type: node.nodeType,
          graphId: graph.graphId,
          graphName: graph.graphName,
          nodeName: node.nodeName,
          nodeNomenclature: node.nodeNomenclature,
          location: node.location,
          content: content,
          metadata: {
            ...node.metadata,
            nodeName: node.nodeName,
            nodeNomenclature: node.nodeNomenclature,
            location: node.location,
            keywords: node.keywords,
            parentNodes: node.parentNodes,
            childNodes: node.childNodes,
            isFinalNode: node.isFinalNode,
            finalNodeName: node.finalNodeName,
            graphName: graph.graphName
          }
        };

        this.documents.set(node.nodeId, doc);
        this.indexDocument(node.nodeId, content);
      });
    });

    // 2. INDEXAR TRANSACCIONES DAG
    const txNodes = this.dagService.getAllNodes?.() || [];
    console.log(`💸 Indexando ${txNodes.length} transacciones...`);
    txNodes.forEach((node: any) => {
      const content = `
        ${node.transaction?.from} 
        ${node.transaction?.to} 
        ${node.transaction?.amount} 
        ${node.transaction?.token}
        transferencia envio pago transaccion
      `;

      const doc = {
        id: node.hash,
        type: 'transaction',
        content,
        metadata: {
          from: node.transaction?.from,
          to: node.transaction?.to,
          amount: node.transaction?.amount,
          token: node.transaction?.token,
          timestamp: node.timestamp,
          anchored: node.anchoredToBlockchain,
          confirmations: node.confirmations,
          parents: node.parentHashes
        }
      };

      this.documents.set(node.hash, doc);
      this.indexDocument(node.hash, content);
    });

    // 3. INDEXAR SESIONES
    const sessionNodes = this.sessionDAGService.getAllNodes?.() || [];
    console.log(`🔐 Indexando ${sessionNodes.length} sesiones...`);
    sessionNodes.forEach((node: any) => {
      const content = `
        ${node.session?.did}
        ${node.session?.walletAddress}
        ${node.session?.deviceInfo}
        ${node.session?.action}
        sesion login autenticacion usuario seguridad
      `;

      const doc = {
        id: node.hash,
        type: 'session',
        content,
        metadata: {
          did: node.session?.did,
          walletAddress: node.session?.walletAddress,
          action: node.session?.action,
          timestamp: node.timestamp,
          anchored: node.anchoredToBlockchain,
          isActive: node.isActive,
          parents: node.parentHashes
        }
      };

      this.documents.set(node.hash, doc);
      this.indexDocument(node.hash, content);
    });

    console.log(`✅ Indexados ${this.documents.size} documentos con ${this.invertedIndex.size} términos únicos`);
  }

  private indexDocument(docId: string, content: string): void {
    for (const token of this.tokenize(content)) {
      if (!this.invertedIndex.has(token)) {
        this.invertedIndex.set(token, new Set());
      }
      this.invertedIndex.get(token)!.add(docId);
    }
  }

  private dfs(startId: string, visited = new Set<string>()): string[] {
    if (visited.has(startId)) return [];
    visited.add(startId);

    const doc = this.documents.get(startId);
    const parents = doc?.metadata?.parentNodes || doc?.metadata?.parents || [];

    const result = [startId];
    for (const parent of parents) {
      if (this.documents.has(parent)) {
        result.push(...this.dfs(parent, visited));
      }
    }
    return result;
  }

  private bfs(startId: string): string[] {
    const visited = new Set<string>();
    const queue = [startId];
    const result: string[] = [];

    while (queue.length) {
      const current = queue.shift()!;
      if (visited.has(current)) continue;
      visited.add(current);
      result.push(current);

      const doc = this.documents.get(current);
      const parents = doc?.metadata?.parentNodes || doc?.metadata?.parents || [];
      queue.push(...parents.filter((p: string) => !visited.has(p) && this.documents.has(p)));
    }
    return result;
  }

  public search(query: string, strategy: 'dfs' | 'bfs' = 'bfs'): SearchResult[] {
    const tokens = this.tokenize(query);
    console.log('🔎 Tokens de búsqueda:', tokens);
    if (!tokens.length) return [];

    const scores = new Map<string, number>();

    for (const token of tokens) {
      if (this.invertedIndex.has(token)) {
        for (const id of this.invertedIndex.get(token)!) {
          scores.set(id, (scores.get(id) || 0) + 100);
        }
      }
    }

    for (const token of tokens) {
      for (const [indexed, docs] of this.invertedIndex.entries()) {
        const sim = this.fuzzyMatch(token, indexed, 0.75);
        if (sim > 0) {
          for (const id of docs) {
            scores.set(id, Math.max(scores.get(id) || 0, sim));
          }
        }
      }
    }

    console.log(`📊 Encontrados ${scores.size} documentos con coincidencias`);

    return Array.from(scores.entries())
      .filter(([_, score]) => score >= 80)
      .map(([id, score]) => {
        const doc = this.documents.get(id)!;
        const path = strategy === 'dfs' ? this.dfs(id) : this.bfs(id);
        
        return {
          id,
          type: doc.type,
          content: doc.content.trim(),
          similarity: Math.round(score),
          metadata: doc.metadata,
          path: path.slice(0, 5),
          depth: path.length,
          graphName: doc.graphName,
          nodeName: doc.nodeName,
          nodeNomenclature: doc.nodeNomenclature,
          location: doc.location
        };
      })
      .sort((a, b) => b.similarity - a.similarity);
  }

  public getLatestTransaction(): SearchResult | null {
    const allDocs = Array.from(this.documents.values());
    const allTransactions = allDocs.filter(doc => doc.type === 'transaction');

    if (allTransactions.length === 0) {
      console.warn('⚠️ getLatestTransaction: No hay transacciones indexadas.');
      return null;
    }

    allTransactions.sort((a, b) => {
      const timestampA = a.metadata?.timestamp || 0;
      const timestampB = b.metadata?.timestamp || 0;
      return timestampB - timestampA;
    });

    const latestDoc = allTransactions[0];

    const result: SearchResult = {
      id: latestDoc.id,
      type: latestDoc.type,
      content: latestDoc.content.trim(),
      similarity: 100,
      metadata: latestDoc.metadata,
      path: [latestDoc.id],
      depth: 1,
      graphName: latestDoc.graphName,
      nodeName: latestDoc.nodeName,
      nodeNomenclature: latestDoc.nodeNomenclature,
      location: latestDoc.location
    };

    return result;
  }

  public getIndexStats() {
    const docs = Array.from(this.documents.values());
    return {
      totalDocuments: this.documents.size,
      totalTerms: this.invertedIndex.size,
      transactionDocs: docs.filter(d => d.type === 'transaction').length,
      sessionDocs: docs.filter(d => d.type === 'session').length,
      jsonGraphDocs: docs.filter(d => !['transaction', 'session'].includes(d.type)).length
    };
  }

  public clearIndex(): void {
    this.invertedIndex.clear();
    this.documents.clear();
    console.log('🗑️ Índice limpiado');
  }
}