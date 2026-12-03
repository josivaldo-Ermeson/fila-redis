# Exercício 4 — Agendador atômico com Lua

**Resposta:** busque membros vencidos, remova-os do Sorted Set e insira-os na fila no mesmo script Redis:

```lua
local itens = redis.call(
  'ZRANGE', KEYS[1], '-inf', ARGV[1],
  'BYSCORE', 'LIMIT', 0, tonumber(ARGV[2])
)
local movidos = 0

for _, item in ipairs(itens) do
  if redis.call('ZREM', KEYS[1], item) == 1 then
    redis.call('LPUSH', KEYS[2], item)
    movidos = movidos + 1
  end
end

return movidos
```

Chame `client.eval(script, { keys: ['tarefas:agendadas', 'tarefas:fila'], arguments: [String(Date.now()), '100'] })`. A atomicidade evita perder uma tarefa entre a remoção e o enfileiramento.

**Implementação:** [agendador.js](../filas-redis/agendador.js).
