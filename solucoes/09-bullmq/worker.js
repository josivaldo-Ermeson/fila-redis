import { Worker, Queue } from 'bullmq';
import { connectionOptions } from './connection.js';

const nomeFila = 'fila-emails';
const queue = new Queue(nomeFila, { connection: connectionOptions() });
const worker = new Worker(nomeFila, async (job) => {
  const tentativa = job.attemptsMade + 1;
  const espera = Number(process.env.TASK_DELAY_MS ?? 500);
  if (espera > 0) await new Promise((resolve) => setTimeout(resolve, espera));
  if (job.data.para.endsWith('@invalido.com') || Number(job.data.falharPor ?? 0) >= tentativa) {
    throw new Error('domínio inexistente ou falha simulada');
  }
  console.log(`[${job.data.prioridade}] e-mail "${job.data.assunto}" enviado para ${job.data.para}`);
  return { enviadoEm: new Date().toISOString() };
}, {
  connection: connectionOptions(),
  concurrency: Number(process.env.WORKERS ?? 5),
});

worker.on('completed', (job) => console.log(`ok   #${job.id} ${job.data.para}`));
worker.on('failed', (job, error) => console.error(`erro #${job?.id} tentativa ${job?.attemptsMade}: ${error.message}`));

let encerrando = false;
async function encerrar() {
  if (encerrando) return;
  encerrando = true;
  await worker.close();
  console.log('falhas consultáveis:', (await queue.getFailed()).map((job) => ({
    id: job.id,
    para: job.data.para,
    tentativas: job.attemptsMade,
    erro: job.failedReason,
  })));
  await queue.close();
}
process.once('SIGINT', encerrar);
process.once('SIGTERM', encerrar);
