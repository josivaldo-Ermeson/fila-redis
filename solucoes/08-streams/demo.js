import { createClient } from 'redis';

const client = createClient({ url: process.env.REDIS_URL ?? 'redis://127.0.0.1:6379' });
client.on('error', (error) => console.error('Redis:', error.message));
await client.connect();

const stream = 'servicos:eventos';
await client.del(stream);
await client.xGroupCreate(stream, 'email', '0', { MKSTREAM: true });
await client.xGroupCreate(stream, 'auditoria', '0');

for (let i = 1; i <= 4; i += 1) {
  await client.xAdd(stream, '*', { tipo: 'pedido', numero: String(i) });
}

const ler = async (grupo, consumidor, count) => {
  const lotes = await client.xReadGroup(grupo, consumidor, { key: stream, id: '>' }, {
    COUNT: count,
    BLOCK: 1000,
  });
  return lotes?.[0]?.messages ?? [];
};

console.log('email/email-1:', (await ler('email', 'email-1', 2)).map((m) => m.message.numero));
console.log('email/email-2:', (await ler('email', 'email-2', 2)).map((m) => m.message.numero));
console.log('auditoria/audit-1:', (await ler('auditoria', 'audit-1', 4)).map((m) => m.message.numero));
await client.quit();
