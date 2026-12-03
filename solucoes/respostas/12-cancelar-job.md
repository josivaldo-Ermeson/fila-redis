# Exercício 12 — Cancelar job

**Resposta:** para um job ainda aguardando, um script Lua deve verificar `status == na_fila`, executar `LREM pdf:fila 1 <id>` e marcar o Hash como `cancelado`. Fazer os três passos atomicamente evita a corrida em que o worker move o job durante o cancelamento.

Para um job em andamento, grave uma flag `cancelRequested` no Hash. O worker verifica a flag entre páginas, interrompe o trabalho, remove o ID da lista de processamento e registra `cancelado`. Ele também precisa verificar a flag antes de marcar o job como concluído.

**Implementação:** [api.js](../pdf-fila/api.js), [worker.js](../pdf-fila/worker.js) e [index.html](../pdf-fila/public/index.html).
