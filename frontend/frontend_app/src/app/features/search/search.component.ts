// src/app/features/search/search.component.ts
import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { SearchIndexerService, SearchResult } from '../../services/search-indexer.service';

@Component({
  selector: 'app-search',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './search.component.html',
  styleUrls: ['./search.component.scss']
})
export class SearchComponent implements OnInit {
  searchQuery = '';
  searchStrategy: 'dfs' | 'bfs' = 'bfs';
  searchResults: SearchResult[] = [];
  isSearching = false;
  searchPerformed = false;

  indexStats = {
    totalDocuments: 0,
    totalTerms: 0,
    transactionDocs: 0,
    sessionDocs: 0,
    jsonGraphDocs: 0
  };

  constructor(private searchIndexer: SearchIndexerService) {}

  async ngOnInit() {
    console.log('🔄 Iniciando carga...');
    try {
      await this.searchIndexer.loadJSONGraphs();
      console.log('✅ JSON cargado, indexando...');
      await this.searchIndexer.indexDAGs();
      this.indexStats = this.searchIndexer.getIndexStats();
      console.log('📊 Stats finales:', this.indexStats);
    } catch (error) {
      console.error('❌ Error en ngOnInit:', error);
    }
  }

  async reindexAll() {
    console.log('🔄 Reindexando todo...');
    try {
      await this.searchIndexer.loadJSONGraphs();
      await this.searchIndexer.indexDAGs();
      this.indexStats = this.searchIndexer.getIndexStats();
      console.log('✅ Reindexación completa');
    } catch (error) {
      console.error('❌ Error reindexando:', error);
    }
  }

  updateIndexStats() {
    this.indexStats = this.searchIndexer.getIndexStats();
  }

  performSearch() {
    if (!this.searchQuery.trim()) return;

    this.isSearching = true;
    this.searchPerformed = true;

    const query = this.searchQuery.trim().toLowerCase();

    // Detectar comandos especiales
    if (query === 'ultima transaccion' || query === 'ultima trasaccion') {
      this.getLatestTransaction();
    } else {
      this.performTextSearch();
    }
  }

  private performTextSearch() {
    setTimeout(() => {
      this.searchResults = this.searchIndexer.search(
        this.searchQuery,
        this.searchStrategy
      );
      this.isSearching = false;
    }, 300);
  }

  private getLatestTransaction() {
    setTimeout(() => {
      const latestTx = this.searchIndexer.getLatestTransaction();
      this.searchResults = latestTx ? [latestTx] : [];
      this.isSearching = false;
    }, 300);
  }

  formatAddress(address: string): string {
    if (!address) return '';
    return `${address.substring(0, 6)}...${address.substring(address.length - 4)}`;
  }

  formatTimestamp(timestamp: number): string {
    return new Date(timestamp).toLocaleString();
  }
}