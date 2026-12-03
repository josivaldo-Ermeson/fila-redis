# Exercício 5 — Retentativa exponencial

**Resposta:** após cada falha, incremente `tentativas`. Se ainda puder tentar de novo, remova o JSON antigo da lista de processamento e guarde o novo JSON no Sorted Set `fila:emails:agendada`, com score `Date.now() + 2 ** tentativas * 1000`. Um agendador move os itens vencidos para a fila principal pelo script Lua do exercício 4.

Com três execuções totais, as falhas 1 e 2 agendam esperas de 2 s e 4 s; a falha 3 envia à DLQ. Para esperar 8 s antes de uma quarta execução, configure quatro execuções totais.

**Implementação:** [fila-redis.js](../filas-redis/fila-redis.js) e [worker.js](../filas-redis/worker.js).
