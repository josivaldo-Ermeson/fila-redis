import { createClient } from 'redis';
import { FilaRedis, KEYS } from './fila-redis.js';

const client = createClient({ url: process.env.REDIS_URL ?? 'redis://127.0.0.1:6379' });
client.on('error', (error) => console.error('Redis:', error.message));
await client.connect();
const fila = new FilaRedis(client);
let encerrando = false;
process.on('SIGINT', () => { encerrando = true; });
process.on('SIGTERM', () => { encerrando = true; });

async function processar(tarefa, numeroDaTentativa) {
  const espera = Number(process.env.TASK_DELAY_MS ?? 0);
  if (espera > 0) await new Promise((resolve) => setTimeout(resolve, espera));
  if (tarefa.dados?.para?.endsWith('@invalido.com')) {
    throw new Error('domínio inexistente');
  }
  if (Number(tarefa.dados?.falharPor ?? 0) >= numeroDaTentativa) {
    throw new Error(`Falha simulada na tentativa ${numeroDaTentativa}`);
  }
}

const agendador = setInterval(() => {
  fila.moverVencidas().catch((error) => console.error('Agendador:', error.message));
}, 500);

while (!encerrando) {
  const resultado = await client.brPop([KEYS.alta, KEYS.normal], 1);
  if (!resultado) continue;

  const tarefa = JSON.parse(resultado.element);
  const tentativa = await client.hIncrBy(KEYS.tentativas, tarefa.id, 1);
  try {
    await processar(tarefa, tentativa);
    await client.hDel(KEYS.tentativas, tarefa.id);
    console.log(`Concluída ${tarefa.id} (${tarefa.prioridade})`);
  } catch (error) {
    const destino = await fila.registrarFalha(tarefa, tentativa);
    console.error(`${tarefa.id}: ${error.message}; ${destino.estado}`);
  }
}

clearInterval(agendador);
await client.quit();
