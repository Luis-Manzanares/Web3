const JavaScriptObfuscator = require('javascript-obfuscator');
const fs = require('fs');

const inputFile = './server.js';
const outputFile = './server.obfuscated.js';

const code = fs.readFileSync(inputFile, 'utf8');

const obfuscatedCode = JavaScriptObfuscator.obfuscate(code, {
    compact: true,
    controlFlowFlattening: true,
    controlFlowFlatteningThreshold: 0.75,
    deadCodeInjection: true,
    deadCodeInjectionThreshold: 0.4,
    debugProtection: false,
    disableConsoleOutput: false,
    identifierNamesGenerator: 'hexadecimal',
    renameGlobals: false,
    rotateStringArray: true,
    selfDefending: true,
    stringArray: true,
    stringArrayThreshold: 0.75,
    transformObjectKeys: true,
    unicodeEscapeSequence: false
}).getObfuscatedCode();

fs.writeFileSync(outputFile, obfuscatedCode);
console.log('Backend ofuscado creado:', outputFile);