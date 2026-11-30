import { FilaCircular } from './fila-circular.js';

const fila = new FilaCircular(3);
fila.enfileirar('A');
fila.enfileirar('B');
console.log(fila.desenfileirar()); // A
fila.enfileirar('C');
fila.enfileirar('D'); // volta ao começo do array
console.log(fila.paraArray()); // [B, C, D]
