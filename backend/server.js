import 'dotenv/config'; // Cargar variables de entorno al inicio
import express from 'express';
import bodyParser from 'body-parser';
import { ES256KSigner } from 'did-jwt';
import { createVerifiableCredentialJwt } from 'did-jwt-vc';
import cors from 'cors';
import { ml_kem512 } from '@noble/post-quantum/ml-kem.js';
import bcrypt from 'bcrypt';

// --- INICIO: Añadidos para el Logging ---
import fs from 'fs/promises'; // Para escribir archivos
import path from 'path'; // Para manejar rutas
import { fileURLToPath } from 'url'; // Para obtener __dirname en ES Modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const logFilePath = path.join(__dirname, 'dapp-errors.jsonl');

/**
 * Función centralizada para escribir logs en el archivo.
 * @param {Error | object} error - El objeto de error o payload.
 * @param {object} context - Contexto adicional (ej. endpoint, walletId).
 */
async function logErrorToFile(error, context = {}) {
  try {
    const logEntry = {
      timestamp: new Date().toISOString(),
      level: 'error',
      source: context.source || 'backend', // 'backend' o 'frontend'
      // Si es un objeto Error, extrae sus propiedades
      message: error instanceof Error ? error.message : JSON.stringify(error),
      stack: error instanceof Error ? error.stack : undefined,
      // Añade el contexto
      context: context
    };
    
    // Convertir a JSON Line y añadir salto de línea
    const logLine = JSON.stringify(logEntry) + '\n';
    
    // Usar appendFile para añadir al final de forma segura
    await fs.appendFile(logFilePath, logLine);
  
  } catch (fsError) {
    // Si el logging falla, solo podemos reportarlo a la consola
    console.error('¡¡¡FALLO CRITICO DEL SISTEMA DE LOGGING!!!', fsError);
    console.error('Error original que no se pudo guardar:', error);
  }
}
// --- FIN: Añadidos para el Logging ---


const app = express();

app.use(cors());
app.use(bodyParser.json());

// In-memory storage replaced by MongoDB
// const users = new Map();

// --- MongoDB Connection ---
import mongoose from 'mongoose';
import User from './models/User.js';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/dapp_wallet';

mongoose.connect(MONGODB_URI)
  .then(() => console.log('✅ Connected to MongoDB'))
  .catch(err => console.error('❌ MongoDB connection error:', err));
// --------------------------

// Generar par de claves Kyber en el backend
const serverKeyPair = ml_kem512.keygen();
const serverPublicKey = serverKeyPair.publicKey;
const serverPrivateKey = serverKeyPair.secretKey;

console.log('Server Kyber ML-KEM 512 keys generated');
console.log('Server public key length:', serverPublicKey.length);
console.log('Server private key length:', serverPrivateKey.length);

// Endpoint para obtener la clave pública del servidor
app.get('/kyber-public-key', (req, res) => {
  res.json({
    publicKey: Array.from(serverPublicKey),
    algorithm: 'ML-KEM-512'
  });
});

// --- INICIO: Nuevo Endpoint de Logging ---
/**
 * Recibe errores desde el frontend (Angular) y los escribe en el archivo de log.
 */
app.post('/api/log-error', async (req, res) => {
  const { errorPayload, context, userWallet } = req.body;
  
  // Pasa el error y el contexto a nuestra función de logging
  await logErrorToFile(errorPayload, { 
    ...context, 
    userWallet, 
    source: 'frontend' 
  });
  
  res.status(200).send({ status: 'Error logged' });
});
// --- FIN: Nuevo Endpoint de Logging ---

app.post('/login', async (req, res) => {
  try {
    const { walletId, privateKey, kyberCiphertext } = req.body;

    console.log('Login attempt:', { walletId, privateKeyLength: privateKey?.length });

    if (!walletId || !privateKey || !kyberCiphertext) {
      return res.status(400).json({ error: 'Faltan datos: Wallet ID, Private Key o Ciphertext' });
    }

    // --- MODIFICADO: Buscar usuario en MongoDB ---
    const user = await User.findOne({ walletId: walletId.toLowerCase() });
    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado' });
    }
    // ---------------------------------------------

    // Limpiar private key de Ganache (remover 0x y convertir a Buffer de 32 bytes)
    let cleanPrivateKey = privateKey.replace('0x', '');
    const privateKeyBuffer = Buffer.from(cleanPrivateKey, 'hex');

    const issuerDid = `did:ethr:ganache:${walletId}`;
    const signer = ES256KSigner(privateKeyBuffer);

    // Decapsular secreto compartido (backend)
    const ciphertextBuffer = new Uint8Array(kyberCiphertext);
    console.log('Received ciphertext length:', ciphertextBuffer.length);
    console.log('Using server private key length:', serverPrivateKey.length);

    const sharedSecret = ml_kem512.decapsulate(ciphertextBuffer, serverPrivateKey);

    console.log('SharedSecret (Kyber, backend):', Buffer.from(sharedSecret).toString('hex'));

    // Crear VC con las credenciales de Ganache
    const vcPayload = {
      sub: walletId,
      nbf: Math.floor(Date.now() / 1000),
      vc: {
        '@context': ['https://www.w3.org/2018/credentials/v1'],
        type: ['VerifiableCredential', 'GanacheWalletCredential'],
        credentialSubject: {
          walletId: walletId,
          role: user.role, // Usar rol de la DB
          blockchain: 'ganache',
          timestamp: Date.now(),
          kyberSecured: true,
          postQuantumSafe: true
        }
      }
    };

    const vcJwt = await createVerifiableCredentialJwt(vcPayload, { did: issuerDid, signer });

    console.log('Login successful for wallet:', walletId);

    res.json({
      vcJwt: vcJwt,
      user: {
        walletId: walletId,
        role: user.role,
        blockchain: 'ganache'
      },
      kyber: {
        algorithm: 'ML-KEM-512',
        sharedSecretVerification: Buffer.from(sharedSecret).toString('hex').substring(0, 16) + '...',
        postQuantumSecure: true
      }
    });
  } catch (error) {
    console.error('ERROR LOGIN:', error);
    // --- MODIFICADO: Registrar el error en el archivo ---
    await logErrorToFile(error, { 
      endpoint: '/login', 
      walletId: req.body?.walletId || 'unknown' 
    });
    // --- FIN MODIFICADO ---
    res.status(500).json({ error: error.message });
  }
});

app.post('/register', async (req, res) => {
  try {
    const { walletId, privateKey, role } = req.body;

    // --- MODIFICADO: Registro con MongoDB ---
    const existingUser = await User.findOne({ walletId: walletId.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({ error: 'El wallet ya existe' });
    }

    const hashedPrivateKey = await bcrypt.hash(privateKey, 10);

    const newUser = new User({
      walletId: walletId.toLowerCase(),
      privateKey: hashedPrivateKey,
      role: role || 'user'
    });

    await newUser.save();
    // ----------------------------------------

    res.status(201).json({
      message: 'Wallet registrado exitosamente',
      user: { id: newUser._id, walletId: newUser.walletId, role: newUser.role }
    });
  } catch (error) {
    console.error('ERROR REGISTER:', error);
    // --- MODIFICADO: Registrar el error en el archivo ---
    await logErrorToFile(error, { 
      endpoint: '/register', 
      walletId: req.body?.walletId || 'unknown' 
    });
    // --- FIN MODIFICADO ---
    res.status(500).json({ error: error.message });
  }
});

app.listen(3000, () => {
  console.log('Backend running on http://localhost:3000');
  console.log('Post-quantum cryptography (ML-KEM 512) enabled');
  console.log('Kyber public key endpoint: GET /kyber-public-key');
  // --- AÑADIDO: Mensaje del servicio de logging ---
  console.log(`Error logging service enabled. Logs will be written to: ${logFilePath}`);
});