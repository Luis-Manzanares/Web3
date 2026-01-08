# 🌐 Post-Quantum Web3 DApp Ecosystem

> **Sistema de Identidad Descentralizada (DID) resistente a computación cuántica.**

Este proyecto es una implementación completa (**Full Stack**) de una aplicación descentralizada (DApp) que integra **Angular 20**, **Node.js**, **MongoDB** y **Smart Contracts** en Ethereum. Su característica distintiva es el uso de **Criptografía Post-Cuántica (Kyber / ML-KEM-512)** para asegurar el intercambio de claves y la autenticación.

![Architecture Diagram](./Diagrama%20Grafo%20Aciclico%20Dirigido%20(Dapp).png)

## ✨ Características Principales

*   **🛡️ Seguridad Post-Cuántica**: Implementación del algoritmo **Kyber (ML-KEM)** para resistencia contra ataques de computación cuántica.
*   **🆔 Identidad Auto-Soberana (SSI)**: Uso de **DIDs (Decentralized Identifiers)** y **Verifiable Credentials (VCs)**.
*   **💰 Smart Contracts**: Lógica de negocio en Blockchain (Ethereum/Ganache) usando **Solidity**.
*   **💾 Persistencia Robusta**: Gestión de usuarios y sesiones mediante **MongoDB**.
*   **⚡ Frontend Moderno**: Interfaz construida con la última versión de **Angular (v20)** y Material Design.

## 🛠️ Tech Stack

### Frontend (`frontend`)
*   **Framework**: Angular 20
*   **Web3**: Web3.js, Ethers.js
*   **Styling**: Angular Material, TailwindCSS

### Backend (`backend`)
*   **Server**: Node.js + Express
*   **Database**: MongoDB + Mongoose
*   **Cryptography**: @noble/post-quantum (Kyber), DID-JWT

### Blockchain (`smart-contracts`)
*   **Framework**: Hardhat
*   **Language**: Solidity
*   **Network**: Ganache (Localhost)

---

## ⚙️ Requisitos Previos

Asegúrate de tener instalado:

1.  **Node.js** (v18+).
2.  **MongoDB** (Debe estar ejecutándose en el puerto 27017).
3.  **Ganache** (Simulador de Blockchain).
4.  **MetaMask** (Extensión de navegador).

---

## 🚀 Instalación y Despliegue

Sigue estos pasos estrictamente en orden:

### 1. Preparar Blockchain (Smart Contracts)
```bash
cd smart-contracts
npm install
# Levanta Ganache antes de ejecutar esto
npx hardhat run scripts/deploy.js --network localhost
```
> ⚠️ **IMPORTANTE**: Copia la dirección del contrato que aparece en la consola (ej: `0x5Fb...`).

### 2. Preparar Backend (Servidor)
```bash
cd ../backend
npm install
# Crea tu archivo de entorno
copy .env.example .env
# Asegúrate de que MongoDB esté corriendo
node server.js
```

### 3. Preparar Frontend (Cliente)
En una nueva terminal:
```bash
cd ../frontend/frontend_app
npm install
ng serve -o
```
Visita `http://localhost:4200`.

---

## 🧪 Uso
1.  **Registro (¡NUEVO!)**: Si eres usuario nuevo, haz clic en **"¿No tienes cuenta? Regístrate"** en la pantalla de login. Ingresa tu Wallet ID de Ganache y una llave privada.
2.  **Login**: Usa las mismas credenciales para entrar.
3.  **Operar**: Interactúa con el contrato inteligente a través de la interfaz segura.

## 🌟 Mejoras Recientes
*   **Seguridad y UX**: Se implementó un sistema de alertas con **SweetAlert2** para mejor feedback.
*   **Registro Integrado**: Flujo completo de registro desde el frontend hacia MongoDB.
*   **Documentación**: Archivos de configuración (`.env.example`, `.gitignore`) estandarizados.

---
*Este proyecto demuestra capacidades avanzadas en seguridad criptográfica post-cuántica y desarrollo Full Stack.*