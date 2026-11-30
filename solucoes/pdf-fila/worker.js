import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFParse } from 'pdf-parse';
import { createClient } from 'redis';

const directory = path.dirname(fileURLToPath(import.meta.url));
const workerId = process.argv[2] ?? 'worker-1';
const maxTentativas = 3;
const atrasoMs = Math.max(0, Number(process.env.ATRASO_POR_PAGINA_MS ?? 400));
const client = createClient({ url: process.env.REDIS_URL ?? 'redis://127.0.0.1:6379' });
client.on('error', (error) => console.error('Redis:', error.message));
await client.connect();
const bloqueante = await client.duplicate().connect();
const processando = `pdf:processando:${workerId}`;
const publicar = (tipo, dados) => client.publish('pdf:eventos', JSON.stringify({ tipo, em: Date.now(), ...dados }));
await mkdir(path.join(directory, 'resultados'), { recursive: true });

async function extrairTexto(id, caminho, nome) {
  const parser = new PDFParse({ data: await readFile(caminho) });
  const paginasKey = `pdf:paginas:${id}`;
  try {
    const { total } = await parser.getInfo();
    await client.hSet(`pdf:job:${id}`, { paginas: String(total) });
    const concluidas = await client.lLen(paginasKey);

    for (let numero = concluidas + 1; numero <= total; numero += 1) {
      if (await client.hGet(`pdf:job:${id}`, 'cancelRequested') === '1') {
        await client.hSet(`pdf:job:${id}`, { status: 'cancelado', pagina: String(numero - 1) });
        await client.lRem(processando, 1, id);
        await publicar('cancelado', { id, nome, pagina: numero - 1, total });
        return { cancelado: true };
      }

      const { text } = await parser.getText({ partial: [numero] });
      await client.rPush(paginasKey, JSON.stringify({ pagina: numero, texto: text }));
      await client.hSet(`pdf:job:${id}`, { pagina: String(numero), status: 'processando' });
      await publicar('progresso', { id, nome, pagina: numero, total });
      if (atrasoMs) await new Promise((resolve) => setTimeout(resolve, atrasoMs));
    }

    if (await client.hGet(`pdf:job:${id}`, 'cancelRequested') === '1') {
      await client.hSet(`pdf:job:${id}`, { status: 'cancelado', pagina: String(total) });
      await client.lRem(processando, 1, id);
      await publicar('cancelado', { id, nome, pagina: total, total });
      return { cancelado: true };
    }

    const paginas = await client.lRange(paginasKey, 0, -1);
    const texto = paginas.map((raw) => JSON.parse(raw).texto).join('\n\n');
    const resultado = `resultados/${id}.txt`;
    await writeFile(path.join(directory, resultado), texto, 'utf8');
    return { resultado, caracteres: texto.length, total };
  } finally {
    await parser.destroy();
  }
}

let rodando = true;
for (const sinal of ['SIGINT', 'SIGTERM']) {
  process.on(sinal, () => {
    console.log(`[${workerId}] encerrando após o job atual...`);
    rodando = false;
  });
}

// A lista é individual por worker; reiniciar com o mesmo ID recupera seus jobs pendentes.
let preso;
while ((preso = await client.lMove(processando, 'pdf:fila', 'RIGHT', 'RIGHT'))) {
  await client.hSet(`pdf:job:${preso}`, { status: 'na_fila' });
  console.log(`[${workerId}] job ${preso} recuperado`);
}

console.log(`[${workerId}] aguardando PDFs...`);
try {
  while (rodando) {
    const id = await bloqueante.blMove('pdf:fila', processando, 'RIGHT', 'LEFT', 5);
    if (id === null) continue;

    const jobKey = `pdf:job:${id}`;
    const { nome, caminho } = await client.hGetAll(jobKey);
    await client.hSet(jobKey, { status: 'processando', worker: workerId, iniciadoEm: String(Date.now()) });
    await publicar('iniciado', { id, nome, worker: workerId });
    console.log(`[${workerId}] processando ${nome}`);

    try {
      const resultado = await extrairTexto(id, caminho, nome);
      if (resultado.cancelado) continue;
      await client.multi()
        .hSet(jobKey, {
          status: 'concluido',
          resultado: resultado.resultado,
          caracteres: String(resultado.caracteres),
          pagina: String(resultado.total),
          concluidoEm: String(Date.now()),
        })
        .hIncrBy('pdf:contagem', 'concluidos', 1)
        .lRem(processando, 1, id)
        .exec();
      await publicar('concluido', { id, nome, caracteres: resultado.caracteres, pagina: resultado.total, total: resultado.total, worker: workerId });
      console.log(`[${workerId}] ${nome}: ${resultado.caracteres} caracteres extraídos`);
    } catch (error) {
      const mensagem = error instanceof Error ? error.message : String(error);
      const tentativas = await client.hIncrBy(jobKey, 'tentativas', 1);
      const desistir = tentativas >= maxTentativas;
      await client.multi()
        .hSet(jobKey, { status: desistir ? 'erro' : 'na_fila', erro: mensagem })
        .lRem(processando, 1, id)
        .lPush(desistir ? 'pdf:falhas' : 'pdf:fila', id)
        .hIncrBy('pdf:contagem', desistir ? 'erros' : 'retentativas', 1)
        .exec();
      await publicar(desistir ? 'erro' : 'reenfileirado', { id, nome, worker: workerId, tentativas, erro: mensagem });
      console.error(`[${workerId}] ${nome}: falha ${tentativas}/${maxTentativas} (${mensagem})`);
    }
  }
} finally {
  await Promise.all([bloqueante.close(), client.close()]);
}
