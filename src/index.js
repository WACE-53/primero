import { initDb } from './db.js';
import { startBot } from './bot.js';
import { startServer } from './server.js';

async function main() {
  console.log('🚀 Iniciando Proyecto Núcleo...');
  
  try {
    // Inicializar base de datos
    await initDb();
    
    // Iniciar servidor API para el dashboard
    startServer();
    
    // Iniciar Bot de Telegram
    startBot();
    
  } catch (error) {
    console.error('❌ Error fatal al iniciar:', error);
  }
}

main();
