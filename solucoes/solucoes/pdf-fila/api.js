import express from 'express';
import multer from 'multer';
import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from 'redis';

const directory = path.dirname(fileURLToPath(import.meta.url));
const uploads = path.join(directory, 'uploads');
await mkdir(uploads, { recursive: true });

const client = createClient({ url: process.env.REDIS_URL ?? 'redis://127.0.0.1:6379' });
const subscriber = client.duplicate();
client.on('error', (error) => console.error('Redis:', error.message));
subscriber.on('error', (error) => console.error('Redis subscriber:', error.message));
await Promise.all([client.connect(), subscriber.connect()]);

const K = {
  fila: 'pdf:fila',
  jobs: 'pdf:jobs',
  eventos: 'pdf:eventos',
  job: (id) => `pdf:job:${id}`,
};
const publicar = (tipo, dados) => client.publish(K.eventos, JSON.stringify({ tipo, em: Date.now(), ...dados }));
const upload = multer({
  dest: uploads,
  limits: { fileSize: 20 * 1024 * 1024, files: 10 },
  fileFilter: (_req, arquivo, aceitar) => aceitar(null, arquivo.mimetype === 'application/pdf'),
});

const app = express();
const clientesSse = new Set();
await subscriber.subscribe(K.eventos, (message) => {
  const frame = `data: ${message}\n\n`;
  for (const response of clientesSse) response.write(frame);
});

app.use(express.static(path.join(directory, 'public')));

app.get('/eventos', (_req, res) => {
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    Connection: 'keep-alive',
  });
  res.flushHeaders();
  res.write('retry: 2000\n\n');
  clientesSse.add(res);
  const heartbeat = setInterval(() => res.write(': keep-alive\n\n'), 20_000);
  res.on('close', () => {
    clearInterval(heartbeat);
    clientesSse.delete(res);
  });
});

app.post('/pdfs', upload.array('arquivos', 10), async (req, res, next) => {
  try {
    if (!req.files?.length) return res.status(400).json({ erro: 'Envie ao menos um arquivo PDF.' });

    const criados = [];
    for (const arquivo of req.files) {
      const id = randomUUID();
      const nome = Buffer.from(arquivo.originalname, 'latin1').toString('utf8');
      const agora = Date.now();
      await client.multi()
        .hSet(K.job(id), {
          id,
          nome,
          caminho: arquivo.path,
          bytes: String(arquivo.size),
          status: 'na_fila',
          tentativas: '0',
          cancelRequested: '0',
          criadoEm: String(agora),
        })
        .zAdd(K.jobs, { score: agora, value: id })
        .lPush(K.fila, id)
        .exec();
      await publicar('na_fila', { id, nome, pagina: 0 });
      criados.push({ id, nome, status: 'na_fila' });
    }
    return res.status(202).json(criados);
  } catch (error) {
    return next(error);
  }
});

app.get('/pdfs/:id', async (req, res, next) => {
  try {
    const job = await client.hGetAll(K.job(req.params.id));
    if (!job.id) return res.status(404).json({ erro: 'Job não encontrado.' });
    return res.json(job);
  } catch (error) {
    return next(error);
  }
});

app.get('/pdfs/:id/texto', async (req, res, next) => {
  try {
    const job = await client.hGetAll(K.job(req.params.id));
    if (job.status !== 'concluido') return res.status(409).json({ erro: `O job está "${job.status ?? 'inexistente'}".` });
    return res.type('text/plain; charset=utf-8').sendFile(job.resultado, { root: directory });
  } catch (error) {
    return next(error);
  }
});

app.delete('/pdfs/:id', async (req, res, next) => {
  try {
    const id = req.params.id;
    const removed = await client.lRem(K.fila, 1, id);
    if (removed) {
      await client.hSet(K.job(id), { status: 'cancelado', cancelRequested: '1' });
      await publicar('cancelado', { id });
      return res.json({ id, status: 'cancelado' });
    }

    const status = await client.hGet(K.job(id), 'status');
    if (!status) return res.status(404).json({ erro: 'Job não encontrado.' });
    if (status === 'processando' || status === 'na_fila') {
      await client.hSet(K.job(id), 'cancelRequested', '1');
      await publicar('cancelamento_solicitado', { id });
      return res.status(202).json({ id, status, cancelamento: 'solicitado' });
    }
    return res.status(409).json({ id, status, erro: 'O job não está aguardando na fila.' });
  } catch (error) {
    return next(error);
  }
});

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(400).json({ erro: error.message });
});

const server = app.listen(Number(process.env.PORT ?? 3200), () => {
  console.log(`Formulário em http://localhost:${server.address().port}`);
});

async function encerrar() {
  server.close();
  await Promise.all([subscriber.close(), client.close()]);
}
process.once('SIGINT', encerrar);
process.once('SIGTERM', encerrar);
