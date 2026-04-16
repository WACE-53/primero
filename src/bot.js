import { Telegraf } from 'telegraf';
import { message } from 'telegraf/filters';
import dotenv from 'dotenv';
import { processMessage, transcribeAudio } from './ai.js';
import { getSession, updateHistory, saveReport, clearSession, updatePillars } from './db.js';
import fs from 'fs';
import path from 'path';
import axios from 'axios';

dotenv.config();

const bot = new Telegraf(process.env.TELEGRAM_BOT_TOKEN);
const PROGRAMMER_CHAT_ID = process.env.PROGRAMMER_CHAT_ID;

// Asegurar que existe carpeta para audios temporales
const tempDir = './temp';
if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir);

bot.start((ctx) => {
  ctx.reply('👋 Hola! Soy Núcleo, tu Analista Técnico. ¿Vienes de una reunión? Cuéntame qué necesita el cliente.');
});

// Manejo de mensajes de texto
bot.on(message('text'), async (ctx) => {
  const userId = ctx.from.id;
  const userText = ctx.message.text;
  const userName = ctx.from.first_name || 'Agente';

  try {
    const session = await getSession(userId);
    const result = await processMessage(userText, session.history);

    // Actualizar pilares en la DB si la IA detectó cambios
    if (result.status) {
      await updatePillars(userId, result.status);
    }

    // Actualizar historial
    await updateHistory(userId, { role: 'user', content: userText });
    await updateHistory(userId, { role: 'assistant', content: result.text });

    // Link al Live Form
    const liveLink = `http://localhost:5173/live-form/${userId}`;
    const responseText = `${result.text}\n\n🔗 [Ver Formulario en Vivo](${liveLink})`;

    // Responder al vendedor
    await ctx.reply(responseText, { parse_mode: 'Markdown', disable_web_page_preview: true });

    // Si el reporte está completo, enviarlo al programador
    if (result.isComplete && PROGRAMMER_CHAT_ID) {
      await bot.telegram.sendMessage(PROGRAMMER_CHAT_ID, result.text, { parse_mode: 'Markdown' });
      await saveReport({ vendor: userName, business: 'Detecting...', content: result.text });
      await ctx.reply('✅ Ficha enviada al equipo de programación. ¡Excelente trabajo!');
      await clearSession(userId);
    }
  } catch (error) {
    console.error(error);
    ctx.reply('⚠️ Hubo un error procesando tu mensaje. Intenta de nuevo.');
  }
});

// Manejo de notas de voz
bot.on(message('voice'), async (ctx) => {
  const userId = ctx.from.id;
  const fileId = ctx.message.voice.file_id;

  try {
    await ctx.reply('🎤 Procesando tu nota de voz...');
    
    // Descargar el archivo de audio
    const fileLink = await ctx.telegram.getFileLink(fileId);
    const audioPath = path.join(tempDir, `${fileId}.ogg`);
    
    const response = await axios({
      method: 'GET',
      url: fileLink.href,
      responseType: 'stream'
    });

    const writer = fs.createWriteStream(audioPath);
    response.data.pipe(writer);

    await new Promise((resolve, reject) => {
      writer.on('finish', resolve);
      writer.on('error', reject);
    });

    // Transcribir con Whisper
    const transcription = await transcribeAudio(audioPath);
    await ctx.reply(`📝 Transcripción: "${transcription}"`);

    // Procesar como si fuera texto
    const session = await getSession(userId);
    const result = await processMessage(transcription, session.history);

    await updateHistory(userId, { role: 'user', content: `[Voz]: ${transcription}` });
    await updateHistory(userId, { role: 'assistant', content: result.text });

    await ctx.reply(result.text, { parse_mode: 'Markdown' });

    if (result.isComplete && PROGRAMMER_CHAT_ID) {
      await bot.telegram.sendMessage(PROGRAMMER_CHAT_ID, result.text, { parse_mode: 'Markdown' });
      await saveReport({ vendor: ctx.from.first_name, content: result.text });
      await clearSession(userId);
    }

    // Limpiar archivo temporal
    fs.unlinkSync(audioPath);
  } catch (error) {
    console.error(error);
    ctx.reply('⚠️ Error al procesar audio. Intenta enviarlo por texto.');
  }
});

export function startBot() {
  bot.launch();
  console.log('🤖 Bot de Núcleo en marcha...');
}

process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));
