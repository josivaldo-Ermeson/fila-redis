# Exercício 10 — Progresso com SSE

**Resposta:** crie `GET /eventos` com cabeçalhos `text/event-stream`, assine `pdf:eventos` numa conexão Redis dedicada e escreva cada payload como `data: ...\n\n`. Quando a resposta fechar, desassine e feche a conexão.

No navegador, substitua o polling por `new EventSource('/eventos')` e atualize o job ao receber `message`. Com 10 jobs consultados uma vez por segundo, o polling gera até 600 requisições HTTP por minuto. SSE mantém uma conexão aberta e envia os eventos.

**Implementação:** [api.js](../pdf-fila/api.js), [worker.js](../pdf-fila/worker.js) e [index.html](../pdf-fila/public/index.html).
