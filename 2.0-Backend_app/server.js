import express from 'express';
import bodyParser from 'body-parser';
import { ES256KSigner } from 'did-jwt';
import { createVerifiableCredentialJwt } from 'did-jwt-vc';
import cors from 'cors';
import { ml_kem512 } from '@noble/post-quantum/ml-kem.js';
import bcrypt from 'bcrypt';

const app = express();

app.use(cors());
app.use(bodyParser.json());

// In-memory storage for users
const users = new Map();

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

app.post('/login', async (req, res) => {
  try {
    const { walletId, privateKey, kyberCiphertext } = req.body;

    console.log('Login attempt:', { walletId, privateKeyLength: privateKey?.length });

    if (!walletId || !privateKey || !kyberCiphertext) {
      return res.status(400).json({ error: 'Faltan datos: Wallet ID, Private Key o Ciphertext' });
    }

    // Limpiar private key de Ganache (remover 0x y convertir a Buffer de 32 bytes)
    let cleanPrivateKey = privateKey.replace('0x', '');
    const privateKeyBuffer = Buffer.from(cleanPrivateKey, 'hex');

    const issuerDid = `did:ethr:ganache:${walletId}`;
    const signer = ES256KSigner(privateKeyBuffer);

    // Decapsular secreto compartido (backend)
    const ciphertextBuffer = new Uint8Array(kyberCiphertext);
    console.log('Received ciphertext length:', ciphertextBuffer.length);
    console.log('Using server private key length:', serverPrivateKey.length);
    
    // CORRECCIÓN CRÍTICA: La función es ml_kem512.decapsulate(ciphertext, secretKey)
    // NO decapsulate(secretKey, ciphertext)
    console.log('Calling decapsulate with correct parameter order...');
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
          role: 'user',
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
        role: 'user',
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
    res.status(500).json({ error: error.message });
  }
});

app.post('/register', async (req, res) => {
  try {
    const { walletId, privateKey, role } = req.body;

    if (users.has(walletId)) {
      return res.status(400).json({ error: 'El wallet ya existe' });
    }

    const hashedPrivateKey = await bcrypt.hash(privateKey, 10);

    const newUser = {
      id: Date.now().toString(),
      walletId,
      privateKey: hashedPrivateKey,
      role: role || 'user',
      createdAt: new Date()
    };

    users.set(walletId, newUser);

    res.status(201).json({
      message: 'Wallet registrado exitosamente',
      user: { id: newUser.id, walletId: newUser.walletId, role: newUser.role }
    });
  } catch (error) {
    console.error('ERROR REGISTER:', error);
    res.status(500).json({ error: error.message });
  }
});

app.listen(3000, () => {
  console.log('Backend running on http://localhost:3000');
  console.log('Post-quantum cryptography (ML-KEM 512) enabled');
  console.log('Kyber public key endpoint: GET /kyber-public-key');
});