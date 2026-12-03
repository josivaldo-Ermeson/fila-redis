# Exercício 11 — Retomar a extração

**Resposta:** após extrair cada página, grave o texto com `RPUSH pdf:paginas:<id>` e atualize o progresso no Hash dentro de um `MULTI`. Na retomada, consulte `LLEN` e comece na página `LLEN + 1`; ao final, una os itens de `LRANGE 0 -1`.

Se o worker cair antes de salvar uma página, ela será extraída novamente. Páginas já salvas permanecem no Redis. Mate o worker durante `apostila-redis.pdf` e reinicie com o mesmo ID para verificar.

**Implementação:** [worker.js](../pdf-fila/worker.js) e [API](../pdf-fila/api.js).
