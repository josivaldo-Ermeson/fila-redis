import express from 'express';
import { Queue } from 'bullmq';
import { connectionOptions } from './connection.js';

const queue = new Queue('fila-emails', { connection: connectionOptions() });
const app = express();
app.use(express.json());

app.post('/emails', async (req, res, next) => {
  try {
    const { para, assunto } = req.body ?? {};
    if (!para || !assunto) return res.status(400).json({ erro: 'Informe "para" e "assunto".' });
    const prioridade = req.body.prioridade ?? 'normal';
    if (!['alta', 'normal'].includes(prioridade)) {
      return res.status(400).json({ erro: 'prioridade deve ser "alta" ou "normal".' });
    }

    const job = await queue.add('email', { para, assunto, prioridade, falharPor: req.body.falharPor }, {
      attempts: 4, // execução inicial + 3 retentativas: 2 s, 4 s e 8 s.
      backoff: { type: 'exponential', delay: 2000 },
      priority: prioridade === 'alta' ? 1 : 10,
      removeOnComplete: 1000,
      removeOnFail: false,
    });
    return res.status(202).json({ id: job.id, status: 'enfileirado', prioridade });
  } catch (error) {
    return next(error);
  }
});

app.get('/status', async (_req, res, next) => {
  try {
    return res.json(await queue.getJobCounts('wait', 'active', 'delayed', 'failed', 'prioritized'));
  } catch (error) {
    return next(error);
  }
});

app.get('/falhas', async (_req, res, next) => {
  try {
    const jobs = await queue.getFailed();
    return res.json(jobs.map((job) => ({
      id: job.id,
      para: job.data.para,
      assunto: job.data.assunto,
      prioridade: job.data.prioridade,
      tentativas: job.attemptsMade,
      erro: job.failedReason,
    })));
  } catch (error) {
    return next(error);
  }
});

app.post('/falhas/reprocessar', async (_req, res, next) => {
  try {
    const jobs = await queue.getFailed();
    for (const job of jobs) await job.retry('failed', { resetAttemptsMade: true });
    return res.json({ reprocessadas: jobs.length });
  } catch (error) {
    return next(error);
  }
});

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ erro: 'Erro interno ao acessar a fila.' });
});

app.listen(Number(process.env.PORT ?? 3300), () => {
  console.log(`API BullMQ ouvindo na porta ${process.env.PORT ?? 3300}`);
});
