import { spawn } from 'node:child_process';
import { createClient } from 'redis';

const redisUrl = process.env.REDIS_URL ?? 'redis://127.0.0.1:6379';
const client = createClient({ url: redisUrl });
client.on('error', (error) => console.error('Redis:', error.message));
await client.connect();

const quantidade = Number(process.env.JOBS ?? 100);
const duracaoMs = Number(process.env.TASK_DELAY_MS ?? 50);
const resultados = [];

for (const workers of [1, 2, 4]) {
  const normal = `bench:${workers}:normal`;
  const alta = `bench:${workers}:alta`;
  const done = `bench:${workers}:done`;
  await client.del(normal, alta, done);
  await client.set(done, '0');
  const inicio = performance.now();
  for (let i = 0; i < quantidade; i += 1) {
    await client.rPush(normal, JSON.stringify({ ms: duracaoMs }));
  }

  const processos = Array.from({ length: workers }, () => spawn(
    process.execPath,
    [new URL('./benchmark-worker.js', import.meta.url).pathname],
    { env: { ...process.env, REDIS_URL: redisUrl, BENCH_NORMAL: normal, BENCH_HIGH: alta, BENCH_DONE: done } },
  ));

  try {
    while (Number(await client.get(done)) < quantidade) {
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    resultados.push({ workers, ms: Math.round(performance.now() - inicio) });
  } finally {
    for (const processo of processos) processo.kill('SIGTERM');
    await Promise.all(processos.map((processo) => new Promise((resolve) => processo.once('exit', resolve))));
  }
}

console.log('workers | tarefas | ms totais | tarefas/s');
for (const { workers, ms } of resultados) {
  console.log(`${workers} | ${quantidade} | ${ms} | ${(quantidade * 1000 / ms).toFixed(1)}`);
}
await client.quit();
