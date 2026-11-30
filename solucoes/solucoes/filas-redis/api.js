import express from 'express';
import { createClient } from 'redis';
import { FilaRedis } from './fila-redis.js';

const client = createClient({ url: process.env.REDIS_URL ?? 'redis://127.0.0.1:6379' });
client.on('error', (error) => console.error('Redis:', error.message));
await client.connect();

const fila = new FilaRedis(client);
const app = express();
app.use(express.json());

app.post('/emails', async (req, res, next) => {
  try {
    const { para, assunto } = req.body ?? {};
    if (!para || !assunto) {
      return res.status(400).json({ erro: 'Informe "para" e "assunto".' });
    }
    const prioridade = req.body.prioridade ?? 'normal';
    if (!['alta', 'normal'].includes(prioridade)) {
      return res.status(400).json({ erro: 'prioridade deve ser "alta" ou "normal".' });
    }
    const tarefa = await fila.enfileirar({ para, assunto, falharPor: req.body.falharPor }, prioridade);
    return res.status(202).json({ id: tarefa.id, status: 'enfileirado', prioridade });
  } catch (error) {
    return next(error);
  }
});

app.get('/status', async (_req, res, next) => {
  try {
    return res.json(await fila.tamanho());
  } catch (error) {
    return next(error);
  }
});

app.get('/falhas', async (_req, res, next) => {
  try {
    return res.json(await fila.listarFalhas());
  } catch (error) {
    return next(error);
  }
});

app.post('/falhas/reprocessar', async (_req, res, next) => {
  try {
    return res.json({ reprocessadas: await fila.reprocessarFalhas() });
  } catch (error) {
    return next(error);
  }
});

app.listen(Number(process.env.PORT ?? 3000), () => {
  console.log(`API de filas ouvindo na porta ${process.env.PORT ?? 3000}`);
});
