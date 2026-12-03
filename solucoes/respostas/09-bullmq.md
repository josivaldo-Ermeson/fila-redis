# Exercício 9 — Migração para BullMQ

**Resposta:** substitua a List manual por `Queue.add`; configure `attempts: 3` e `backoff`; consuma com `Worker`; consulte falhas com `queue.getFailed()`. Mantenha a rota Express retornando HTTP 202 assim que o job for aceito.

BullMQ passa a cuidar de estados, locks, recuperação, retentativas, prioridade e atraso. Compare as linhas e os comportamentos com o projeto de fila manual.

**Implementação:** [API](../09-bullmq/api.js), [worker](../09-bullmq/worker.js) e [conexão](../09-bullmq/connection.js).
