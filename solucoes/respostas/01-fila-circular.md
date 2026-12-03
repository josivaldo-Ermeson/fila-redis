# Exercício 1 — Fila circular

**Resposta:** implemente a fila com um array fixo, índices `inicio` e `fim`, e um contador `tamanho`. Atualize os índices por módulo da capacidade. Lance erro ao enfileirar quando `tamanho === capacidade`; retorne `undefined` ao desenfileirar uma fila vazia.

**Conclusão:** enfileirar e desenfileirar são O(1). O espaço é O(N) e fica limitado à capacidade, ao contrário da fila de índices dinâmica do exemplo base.

**Implementação:** [fila-circular.js](../01-fila-circular/fila-circular.js). Rode `node solucoes/01-fila-circular/exemplo.js`.
