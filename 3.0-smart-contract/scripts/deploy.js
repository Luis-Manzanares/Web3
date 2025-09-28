const hre = require("hardhat");
const fs = require('fs');
const path = require('path');
require('dotenv').config();

async function main() {
  const [deployer] = await hre.ethers.getSigners();

  // Verificar saldo
 const balance = await hre.ethers.provider.getBalance(deployer.address);
  console.log("Deployer:", deployer.address);
  console.log("Balance:", hre.ethers.formatEther(balance), "ETH");

  if (balance <= 0) {
    throw new Error("Saldo insuficiente para deploy. Deposita ETH en esta wallet.");
  }

  // Obtener contract factory
  const SimpleTransfer = await hre.ethers.getContractFactory("SimpleTransfer");

  console.log("Deploying SimpleTransfer contract...");
  const simpleTransfer = await SimpleTransfer.deploy({
    gasLimit: 3000000,
    gasPrice: hre.ethers.parseUnits("20", "gwei")
  });

  await simpleTransfer.waitForDeployment();
  const contractAddress = await simpleTransfer.getAddress();
  console.log("SimpleTransfer deployed to:", contractAddress);

  // Guardar contract-info.json en smart-contract
  const contractInfo = {
    address: contractAddress,
    abi: SimpleTransfer.interface.formatJson(),
    network: hre.network.name,
    deployedBy: deployer.address,
    deployedAt: new Date().toISOString(),
    blockNumber: await hre.ethers.provider.getBlockNumber()
  };

  const contractInfoPath = path.join(__dirname, 'contract-info.json');
  fs.writeFileSync(contractInfoPath, JSON.stringify(contractInfo, null, 2));
  console.log("Contract info saved to:", contractInfoPath);

  // Guardar también en frontend assets si existe
  const frontendAssetsPath = path.join(__dirname, '../1.0-Frontend_app/frontend_app/src/assets/contract-info.json');
  try {
    const assetsDir = path.dirname(frontendAssetsPath);
    if (fs.existsSync(assetsDir)) {
      fs.writeFileSync(frontendAssetsPath, JSON.stringify(contractInfo, null, 2));
      console.log("Contract info also saved to frontend assets:", frontendAssetsPath);
    } else {
      console.log("Frontend assets directory not found. Copy contract-info.json manually if needed.");
    }
  } catch (error) {
    console.log("Could not save to frontend assets automatically.");
  }

  // Verificar contrato llamando función
  try {
    const transferCount = await simpleTransfer.getTransferCount();
    console.log("Contract verification successful. Initial transfer count:", transferCount.toString());
  } catch (error) {
    console.error("Contract verification failed:", error.message);
  }

  console.log("\n=== Deployment Summary ===");
  console.log("Contract Address:", contractAddress);
  console.log("Network:", hre.network.name);
  console.log("Deployer:", deployer.address);
  console.log("=========================");
}

main()
  .then(() => {
    console.log("Deployment completed successfully!");
    process.exit(0);
  })
  .catch((error) => {
    console.error("Deployment failed:", error);
    process.exit(1);
  });
