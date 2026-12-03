# Exercício 7 — Prioridade e confiabilidade

**Resposta:** com duas Lists, passe primeiro a fila alta para `BRPOP`, por exemplo `brPop(['fila:emails:alta', 'fila:emails:normal'], 0)`. O Redis verifica as chaves na ordem fornecida.

Esse consumo não é confiável: `BRPOP` remove a mensagem antes de processá-la, então uma queda do worker pode perdê-la. A solução é transferir atomicamente para uma lista de processamento com `BLMOVE`, confirmar com `LREM` ao concluir e recuperar itens pendentes após uma queda. Para preservar prioridade estrita com várias filas e transferência atômica, use um script Lua que escolha alta primeiro e mova para processamento.

**Implementação e discussão:** [api.js](../filas-redis/api.js), [worker.js](../filas-redis/worker.js) e [fila-redis.js](../filas-redis/fila-redis.js).
