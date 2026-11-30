import { randomUUID } from 'node:crypto';

export const KEYS = {
  normal: 'fila:tarefas',
  alta: 'fila:tarefas:alta',
  processando: 'fila:processando',
  falhas: 'fila:falhas',
  atrasadas: 'fila:atrasadas',
  tentativas: 'fila:tentativas',
  staging: 'fila:reprocessar:staging',
};

export const MOVER_VENCIDAS_LUA = `
local itens = redis.call('ZRANGEBYSCORE', KEYS[1], '-inf', ARGV[1], 'LIMIT', 0, tonumber(ARGV[2]))
local movidos = 0
for _, item in ipairs(itens) do
  if redis.call('ZREM', KEYS[1], item) == 1 then
    local tarefa = cjson.decode(item)
    local destino = KEYS[3]
    if tarefa.prioridade == 'alta' then destino = KEYS[2] end
    redis.call('LPUSH', destino, item)
    movidos = movidos + 1
  end
end
return movidos
`;

export class FilaRedis {
  constructor(client) {
    this.client = client;
  }

  async enfileirar(dados, prioridade = 'normal') {
    if (!['alta', 'normal'].includes(prioridade)) {
      throw new TypeError('prioridade deve ser "alta" ou "normal".');
    }
    const tarefa = { id: randomUUID(), dados, prioridade };
    const chave = prioridade === 'alta' ? KEYS.alta : KEYS.normal;
    await this.client.lPush(chave, JSON.stringify(tarefa));
    return tarefa;
  }

  async moverVencidas(agora = Date.now(), limite = 100) {
    return this.client.eval(MOVER_VENCIDAS_LUA, {
      keys: [KEYS.atrasadas, KEYS.alta, KEYS.normal],
      arguments: [String(agora), String(limite)],
    });
  }

  async registrarFalha(tarefa, numeroDaTentativa, maxRetentativas = 3) {
    if (numeroDaTentativa <= maxRetentativas) {
      const esperaMs = 2 ** numeroDaTentativa * 1000;
      await this.client.zAdd(KEYS.atrasadas, {
        score: Date.now() + esperaMs,
        value: JSON.stringify(tarefa),
      });
      return { estado: 'agendada', esperaMs };
    }

    await this.client.lPush(KEYS.falhas, JSON.stringify(tarefa));
    return { estado: 'falha' };
  }

  async listarFalhas() {
    const tarefas = await this.client.lRange(KEYS.falhas, 0, -1);
    return tarefas.map((raw) => JSON.parse(raw));
  }

  async tamanho() {
    const [normal, alta, atrasadas, falhas] = await Promise.all([
      this.client.lLen(KEYS.normal),
      this.client.lLen(KEYS.alta),
      this.client.zCard(KEYS.atrasadas),
      this.client.lLen(KEYS.falhas),
    ]);
    return { pendentes: normal + alta, atrasadas, falhas };
  }

  async reprocessarFalhas() {
    let total = 0;
    // O staging permite escolher a fila de destino pela prioridade sem perder o item.
    while (true) {
      const raw = await this.client.lMove(KEYS.falhas, KEYS.staging, 'RIGHT', 'LEFT');
      if (raw === null) break;
      const tarefa = JSON.parse(raw);
      await this.client.hDel(KEYS.tentativas, tarefa.id);
      await this.client.lPush(
        tarefa.prioridade === 'alta' ? KEYS.alta : KEYS.normal,
        raw,
      );
      await this.client.lRem(KEYS.staging, 1, raw);
      total += 1;
    }
    return total;
  }
}
