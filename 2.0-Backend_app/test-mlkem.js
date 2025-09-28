// Crear un archivo test-mlkem.js en tu backend para probar la API
import * as mlkem from 'mlkem';

console.log('mlkem exports:', Object.keys(mlkem));

// Verificar qué hay disponible en MlKem512
if (mlkem.MlKem512) {
  const instance = new mlkem.MlKem512();
  console.log('MlKem512 methods:', Object.getOwnPropertyNames(Object.getPrototypeOf(instance)));
  console.log('MlKem512 constructor methods:', Object.getOwnPropertyNames(mlkem.MlKem512));
}

// Verificar otras exportaciones
console.log('Available in mlkem:', Object.keys(mlkem));