import { bootstrapApplication } from '@angular/platform-browser';
import 'zone.js';

import { App } from './app/app';
import { provideRouter } from '@angular/router';
import { routes } from './app/app.routes';
import { Buffer } from 'buffer';
import { provideHttpClient } from '@angular/common/http';  // 👈 IMPORTANTE

(window as any).Buffer = Buffer;

bootstrapApplication(App, {
  providers: [
    provideRouter(routes),
    provideHttpClient()  // 👈 aquí registramos HttpClient globalmente
  ]
}).catch(err => console.error(err));
