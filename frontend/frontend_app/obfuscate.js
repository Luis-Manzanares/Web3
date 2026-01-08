const JavaScriptObfuscator = require('javascript-obfuscator');
const fs = require('fs');
const path = require('path');

const distFolder = './dist/frontend_app/browser';

function obfuscateFile(filePath) {
    const code = fs.readFileSync(filePath, 'utf8');
    
    const obfuscatedCode = JavaScriptObfuscator.obfuscate(code, {
        compact: true,
        controlFlowFlattening: true,
        controlFlowFlatteningThreshold: 0.75,
        deadCodeInjection: true,
        deadCodeInjectionThreshold: 0.4,
        debugProtection: false,
        disableConsoleOutput: true,
        identifierNamesGenerator: 'hexadecimal',
        renameGlobals: false,
        rotateStringArray: true,
        selfDefending: true,
        stringArray: true,
        stringArrayThreshold: 0.75,
        transformObjectKeys: true,
        unicodeEscapeSequence: false
    }).getObfuscatedCode();
    
    fs.writeFileSync(filePath, obfuscatedCode);
    console.log('Ofuscado:', filePath);
}

function obfuscateFolder(folderPath) {
    const files = fs.readdirSync(folderPath);
    
    files.forEach(file => {
        const fullPath = path.join(folderPath, file);
        const stat = fs.statSync(fullPath);
        
        if (stat.isDirectory()) {
            obfuscateFolder(fullPath);
        } else if (file.endsWith('.js')) {
            obfuscateFile(fullPath);
        }
    });
}

console.log('Iniciando ofuscación...');
obfuscateFolder(distFolder);
console.log('¡Ofuscación completada!');