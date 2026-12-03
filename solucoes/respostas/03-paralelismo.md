# Exercício 3 — Medindo paralelismo

**Resposta:** enfileire 100 tarefas válidas e compare 1, 2 e 4 workers. Cronometre do começo do envio até a fila principal **e as listas de processamento** ficarem vazias. Apenas verificar a fila principal não basta: pode haver tarefas ainda em execução.

Com o atraso didático de 500 ms por tarefa, os tempos ideais são aproximadamente 50 s, 25 s e 12,5 s. Esses são valores teóricos, não medições. O benchmark imprime os tempos reais no ambiente em que for executado.

O ganho deixa de ser linear por causa de inicialização, Redis, rede, escalonamento e disputa por CPU ou disco.

**Arquivos:** [benchmark.js](../filas-redis/benchmark.js) e [benchmark-worker.js](../filas-redis/benchmark-worker.js). Use o comando e a tabela de [solucoes/README.md](../README.md#3-paralelismo).
