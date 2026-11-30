const MOVER_VENCIDAS = `
local itens = redis.call('ZRANGEBYSCORE', KEYS[1], '-inf', ARGV[1], 'LIMIT', 0, 100)
local movidos = 0
for _, item in ipairs(itens) do
  if redis.call('ZREM', KEYS[1], item) == 1 then
    redis.call('LPUSH', KEYS[2], item)
    movidos = movidos + 1
  end
end
return movidos
`;

export async function moverVencidas(client, agora = Date.now()) {
  return client.eval(MOVER_VENCIDAS, {
    keys: ['tarefas:agendadas', 'tarefas:fila'],
    arguments: [String(agora)],
  });
}
