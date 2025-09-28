require("@nomicfoundation/hardhat-toolbox");
require('dotenv').config(); // ✅ Importar dotenv para leer variables de entorno

module.exports = {
  solidity: {
    version: "0.8.19",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200
      }
    }
  },
  networks: {
    ganache: {
      url: process.env.GANACHE_URL, // ✅ Tomar la URL desde el .env
      accounts: [process.env.PRIVATE_KEY], // ✅ Tomar la private key desde el .env
      chainId: 1337,
      gas: 6000000,
      gasPrice: 20000000000
    },
    localhost: {
      url: "http://127.0.0.1:8545",
      chainId: 31337
    }
  },
  paths: {
    sources: "./contracts",
    tests: "./test",
    cache: "./cache",
    artifacts: "./artifacts"
  },
  mocha: {
    timeout: 40000
  }
};
