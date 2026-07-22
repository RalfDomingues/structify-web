import { mkdir, writeFile } from 'node:fs/promises';

const apiUrl = process.env.STRUCTIFY_API_URL?.trim() || 'http://localhost:8080';
const conteudo = `globalThis.structifyConfig = ${JSON.stringify({ apiUrl }, null, 2)};\n`;

await mkdir(new URL('../public/', import.meta.url), { recursive: true });
await writeFile(new URL('../public/config.js', import.meta.url), conteudo, 'utf8');

console.log(`Configuracao gerada para a API em ${apiUrl}`);
