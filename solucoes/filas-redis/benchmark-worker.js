import { createClient } from 'redis';

const client = createClient({ url: process.env.REDIS_URL ?? 'redis://127.0.0.1:6379' });
client.on('error', (error) => console.error('Redis:', error.message));
await client.connect();

while (true) {
  const resultado = await client.brPop([process.env.BENCH_HIGH, process.env.BENCH_NORMAL], 1);
  if (!resultado) continue;
  const tarefa = JSON.parse(resultado.element);
  await new Promise((resolve) => setTimeout(resolve, tarefa.ms));
  await client.incr(process.env.BENCH_DONE);
}
