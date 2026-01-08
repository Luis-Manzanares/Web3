import { Routes } from '@angular/router';
import { LoginComponent } from './features/login/login';
import { TransferComponent } from './features/transfer/transfer';
import { SearchComponent } from './features/search/search.component';

export const routes: Routes = [
  { path: '', redirectTo: '/login', pathMatch: 'full' },
  { path: 'login', component: LoginComponent },
    { path: 'search', component: SearchComponent },
  { path: 'transfer', component: TransferComponent },
  
  { path: '**', redirectTo: '/login' }
];
