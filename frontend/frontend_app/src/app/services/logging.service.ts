// Ruta: src/app/services/logging.service.ts

import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';

@Injectable({
  providedIn: 'root'
})
export class LoggingService {

  // Apunta al nuevo endpoint en tu backend
  private backendLogUrl = 'http://localhost:3000/api/log-error';

  constructor(private http: HttpClient) { }

  /**
   * Registra un error en el backend.
   * @param error El objeto de error (capturado con catch)
   * @param context Un string que describe dónde ocurrió (ej. 'WalletService.sendTransaction')
   * @param userWallet La wallet del usuario actual, si se conoce
   */
  public logError(error: any, context: string, userWallet: string = 'unknown') {
    
    // Extraemos la información relevante del error.
    // Los errores de Web3 (como los de Ganache) a menudo tienen 'code' y 'data'.
    const errorPayload = {
      message: error.message || 'Error desconocido en el frontend',
      stack: error.stack || null,
      code: error.code || null, // Muy útil para errores de Web3/RPC
      data: error.data || null, // Puede contener la 'revert reason'
    };

    const logData = {
      errorPayload,
      context,
      userWallet,
      userAgent: navigator.userAgent,
      timestamp: new Date().toISOString()
    };

    // Enviamos el log al backend.
    // Esto es "fire-and-forget" (dispara y olvida). 
    // No queremos que un fallo en el logging bloquee la app.
    this.http.post(this.backendLogUrl, logData).subscribe({
      next: () => { /* Log enviado */ },
      error: (err) => {
        // Si falla el envío del log, solo lo mostramos en la consola.
        console.error('¡FALLO AL ENVIAR EL LOG AL BACKEND!', err);
        console.error('Error original que no se pudo enviar:', logData);
      }
    });
  }
}