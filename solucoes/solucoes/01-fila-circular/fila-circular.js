export class FilaCircular {
  constructor(capacidade) {
    if (!Number.isInteger(capacidade) || capacidade <= 0) {
      throw new RangeError('A capacidade deve ser um inteiro positivo.');
    }

    this.capacidade = capacidade;
    this.itens = new Array(capacidade);
    this.inicio = 0;
    this.fim = 0; // próxima posição livre
    this.quantidade = 0;
  }

  enfileirar(valor) {
    if (this.estaCheia()) throw new Error('FilaCircular cheia.');
    this.itens[this.fim] = valor;
    this.fim = (this.fim + 1) % this.capacidade;
    this.quantidade += 1;
  }

  desenfileirar() {
    if (this.estaVazia()) throw new Error('FilaCircular vazia.');
    const valor = this.itens[this.inicio];
    this.itens[this.inicio] = undefined;
    this.inicio = (this.inicio + 1) % this.capacidade;
    this.quantidade -= 1;
    return valor;
  }

  primeiro() {
    if (this.estaVazia()) throw new Error('FilaCircular vazia.');
    return this.itens[this.inicio];
  }

  tamanho() {
    return this.quantidade;
  }

  estaVazia() {
    return this.quantidade === 0;
  }

  estaCheia() {
    return this.quantidade === this.capacidade;
  }

  paraArray() {
    return Array.from({ length: this.quantidade }, (_, offset) =>
      this.itens[(this.inicio + offset) % this.capacidade],
    );
  }
}
