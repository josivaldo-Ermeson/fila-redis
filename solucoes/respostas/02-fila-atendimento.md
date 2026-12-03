# Exercício 2 — Fila de atendimento no Redis

**Resposta:** `LPUSH` + `RPOP` e `RPUSH` + `LPOP` preservam FIFO. `LPUSH` + `LPOP` usa a mesma ponta e produz LIFO.

```text
DEL fila:atendimento
LPUSH fila:atendimento Ana Bruno Caio Dani Eva
RPOP fila:atendimento       # Ana
RPOP fila:atendimento       # Bruno
LINDEX fila:atendimento -1 # Caio
LLEN fila:atendimento      # 3

DEL fila:atendimento
RPUSH fila:atendimento Ana Bruno Caio Dani Eva
LPOP fila:atendimento       # Ana
LPOP fila:atendimento       # Bruno
LINDEX fila:atendimento 0  # Caio
LLEN fila:atendimento      # 3

DEL fila:atendimento
LPUSH fila:atendimento Ana Bruno Caio Dani Eva
LPOP fila:atendimento       # Eva
LPOP fila:atendimento       # Dani
```

**Arquivo executável:** [comandos.txt](../02-redis-cli/comandos.txt).
