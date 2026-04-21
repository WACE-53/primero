import { initDb } from './db.js';
import { startBot } from './bot.js';
import { startServer } from './server.js';

async function main() {
  console.log('🚀 Iniciando Proyecto Núcleo...');
  initDb();
  startServer();
  await startBot();
}

main().catch((error) => {
  console.error('❌ Error fatal al iniciar:', error);
  process.exit(1);
});
