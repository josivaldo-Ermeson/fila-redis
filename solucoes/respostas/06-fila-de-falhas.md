# Exercício 6 — Painel da fila de falhas

**Resposta:** `GET /falhas` lê `fila:emails:falhas` com `LRANGE` e converte cada item com `JSON.parse`. `POST /falhas/reprocessar` zera as tentativas e devolve os itens para a fila.

Como a tarefa é um JSON, `LMOVE` sozinho não consegue alterar seu campo `tentativas`. Faça a leitura, transformação, remoção e reenvio num script Lua atômico, ou mude o modelo para listas com IDs e dados em Hashes. Assim um worker não consome uma tarefa antes de zerar o contador.

**Implementação das rotas:** [api.js](../filas-redis/api.js). A lógica da fila fica em [fila-redis.js](../filas-redis/fila-redis.js).
