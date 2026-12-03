# Soluções dos exercícios de filas

As soluções ficam em `solucoes/`, dentro do repositório, e mantêm os exemplos originais em `exemplos/`, `filas-redis/` e `pdf-fila/` sem alterações. Os projetos desta pasta são cópias independentes para comparação. A execução requer Node.js 22 ou superior e Redis 6.2 ou superior, como os projetos do tutorial.

## Respostas separadas

O gabarito também está dividido em [12 arquivos, um por exercício](respostas/README.md). Os arquivos executáveis continuam nesta pasta para consulta e execução.


## Preparar

```sh
cd solucoes
npm install
docker run -d --name redis-solucoes -p 6379:6379 redis:8
```

Use terminais separados para iniciar cada API ou worker. Defina `REDIS_URL` se o Redis estiver em outro endereço.

## 1. Fila circular

**Arquivos:** `01-fila-circular/fila-circular.js`, `01-fila-circular/exemplo.js`.

**Comando:** `node 01-fila-circular/exemplo.js`.

O `exemplos/05-filas-js/fila.js` original usa um objeto dinâmico e índices que crescem sem limite fixo. `FilaCircular` tem capacidade fixa `N` e índices que voltam ao início; seu uso de memória lógico é limitado e, portanto, mais previsível. O exemplo base continua disponível para comparar.

## 2. Ordem no Redis

**Arquivo:** `02-redis-cli/comandos.txt`.

**Comando:** `redis-cli < 02-redis-cli/comandos.txt`.

`LPUSH` + `RPOP` atende Ana e Bruno, deixa Eva no índice zero e tamanho 3. `RPUSH` + `LPOP` atende Ana e Bruno, deixa Carla primeiro e tamanho 3. `LPUSH` + `LPOP` atende Eva e Diego, deixa Carla primeiro e tamanho 3. Os dois primeiros pares usam pontas opostas e preservam FIFO; no último, inserir e remover pela mesma ponta inverte a ordem, como uma pilha LIFO.

## 3. Paralelismo

**Arquivos:** `filas-redis/benchmark.js`, `filas-redis/benchmark-worker.js`.

**Comando:** `JOBS=100 TASK_DELAY_MS=50 node filas-redis/benchmark.js`.

O benchmark enfileira 100 tarefas, inicia 1, 2 e 4 workers e mede do início do enfileiramento até a conclusão. Cada tarefa simula 50 ms de trabalho. A tabela ideal é referência matemática, sem custo do Redis, inicialização ou contenção; o programa imprime os tempos medidos ao ser executado.

| Workers | Tempo ideal | Medição neste ambiente |
| ---: | ---: | --- |
| 1 | 5,00 s | não executada: sem Redis/Docker |
| 2 | 2,50 s | não executada: sem Redis/Docker |
| 4 | 1,25 s | não executada: sem Redis/Docker |

O ganho não é infinito: Redis, rede, serialização e coordenação têm custo, tarefas disputam CPU e disco, e trechos sequenciais continuam limitando o paralelismo.

## 4. Agendador atômico com Lua

**Arquivos:** `filas-redis/agendador.js`, `filas-redis/agendador-demo.js`.

**Comandos:** `redis-cli ZADD tarefas:agendadas 0 '{"id":"demo"}'`; `node filas-redis/agendador-demo.js`; `redis-cli LRANGE tarefas:fila 0 -1`.

`moverVencidas` busca até 100 itens vencidos, remove-os do Sorted Set e os coloca na List dentro de `client.eval`. A busca e a movimentação são executadas atomicamente.

## 5. Espera exponencial

**Arquivos:** `filas-redis/fila-redis.js`, `filas-redis/worker.js`.

**Comandos:** `npm run api:redis`; em outro terminal `npm run worker:redis`. Para simular três retentativas e a DLQ: `curl -X POST http://localhost:3000/emails -H 'Content-Type: application/json' -d '{"para":"ana@ifpb.edu.br","assunto":"teste","falharPor":4}'`.

As falhas agendam a próxima execução num Sorted Set após 2, 4 e 8 segundos. A tarefa só vai para a DLQ após esgotar essas três retentativas.

## 6. DLQ

**Arquivos:** `filas-redis/api.js`, `filas-redis/fila-redis.js`.

**Comandos:** `curl http://localhost:3000/falhas`; `curl -X POST http://localhost:3000/falhas/reprocessar`.

O primeiro lista a DLQ. O segundo usa `lMove` para devolver cada job à fila correspondente à prioridade e apaga seu contador de tentativas.

## 7. Prioridade e confiabilidade

**Arquivos:** `filas-redis/api.js`, `filas-redis/worker.js`, `filas-redis/fila-redis.js`.

**Comando:** `curl -X POST http://localhost:3000/emails -H 'Content-Type: application/json' -d '{"para":"ana@ifpb.edu.br","assunto":"urgente","prioridade":"alta"}'`.

A API também aceita `prioridade: "normal"`; `BRPOP` consulta primeiro a lista alta. Esse worker remove o job antes de processar, então uma queda no meio do trabalho pode perdê-lo. A solução é a abordagem do exemplo original: mover a tarefa atomicamente para uma lista `processando` com `BLMOVE`, confirmar com `LREM` após concluir e recuperar itens não confirmados. Redis documenta esse padrão de reivindicação e confirmação na [fila com node-redis](https://redis.io/docs/latest/develop/use-cases/job-queue/nodejs/).

## 8. Grupos de Streams

**Arquivo:** `08-streams/demo.js`.

**Comando:** `npm run streams`.

Cria grupos `email` e `auditoria`, publica quatro mensagens, e lê duas com cada consumidor de `email`. A soma dos dois consumidores `email` cobre quatro mensagens; o consumidor de `auditoria` também recebe as quatro, pois cada grupo mantém seu próprio cursor.

## 9. Migração para BullMQ

**Arquivos:** `09-bullmq/api.js`, `09-bullmq/worker.js`, `09-bullmq/connection.js`.

**Comandos:** `npm run api:bullmq`; em outro terminal `WORKERS=2 npm run worker:bullmq`. Enfileire uma falha consultável com `curl -X POST http://localhost:3300/emails -H 'Content-Type: application/json' -d '{"para":"teste@ifpb.edu.br","assunto":"falha","falharPor":4}'`.

A API mantém `/emails` e `/status`, acrescentando `/falhas` e `/falhas/reprocessar`. BullMQ administra estado e locks de jobs, recuperação de jobs interrompidos, prioridades, retentativas e a lista de falhas. Esta cópia usa quatro execuções totais (a inicial e três retentativas) para preservar os atrasos de 2, 4 e 8 segundos. `attempts` conta execuções totais; para limitar a três execuções totais, ajuste para `3`, conforme o [guia de tentativas BullMQ](https://docs.bullmq.io/guide/retrying-failing-jobs).

Contagem atual do código principal: implementação própria (fila, worker e API), 196 linhas; BullMQ (API, worker e conexão), 123 linhas. Recalcule com `wc -l filas-redis/fila-redis.js filas-redis/worker.js filas-redis/api.js 09-bullmq/api.js 09-bullmq/worker.js 09-bullmq/connection.js`. A implementação BullMQ terceiriza estados, locks e agendamento de retry.

## 10. SSE para progresso

**Arquivos:** `pdf-fila/api.js`, `pdf-fila/worker.js`, `pdf-fila/public/index.html`.

**Comandos:** `npm run api:pdf`; em outro terminal `npm run worker:pdf`; abra `http://localhost:3200` e envie PDFs.

| Abordagem com 10 jobs na tela | Requisições HTTP por minuto |
| --- | ---: |
| `setInterval` original, buscando cada job a cada 1 s | 600 |
| `EventSource('/eventos')` | 1 conexão aberta; nenhuma consulta periódica |

O navegador atualiza a linha do job por evento enviado pelo canal `pdf:eventos`; o servidor mantém uma assinatura Redis e repassa as mensagens como SSE.

## 11. Retomar extração

**Arquivos:** `pdf-fila/api.js`, `pdf-fila/worker.js`.

**Fluxo:** iniciar a API com `npm run api:pdf`; em outro terminal iniciar `ATRASO_POR_PAGINA_MS=500 node pdf-fila/worker.js worker-1`; enviar a amostra com `curl -F 'arquivos=@../pdf-fila/amostras/apostila-redis.pdf' http://localhost:3200/pdfs`; depois de algumas páginas, interromper o processo com `kill -9 <pid>` e reiniciá-lo com `node pdf-fila/worker.js worker-1`.

Cada página extraída é adicionada por `RPUSH` em `pdf:paginas:<id>`. Na retomada, o worker começa em `LLEN + 1`; a amostra existe no repositório. O teste de interrupção não foi executado neste ambiente porque Redis e Docker não estão disponíveis.

## 12. Cancelar job

**Arquivos:** `pdf-fila/api.js`, `pdf-fila/worker.js`, `pdf-fila/public/index.html`.

**Comando:** `curl -X DELETE http://localhost:3200/pdfs/<id>`.

Se o ID ainda está em `pdf:fila`, a API o remove com `LREM` e marca `cancelado`. Se já está em processamento, o job saiu da fila; a API grava `cancelRequested` no Hash `pdf:job:<id>`. O worker verifica esse sinal entre páginas e encerra cooperativamente. Uma extração de página já iniciada não pode ser interrompida imediatamente.
