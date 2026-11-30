import { createClient } from 'redis';
import { moverVencidas } from './agendador.js';

const client = createClient({ url: process.env.REDIS_URL ?? 'redis://127.0.0.1:6379' });
client.on('error', (error) => console.error('Redis:', error.message));
await client.connect();
console.log(`Tarefas movidas: ${await moverVencidas(client)}`);
await client.quit();
