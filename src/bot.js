import { Telegraf } from 'telegraf';
import { message } from 'telegraf/filters';
import dotenv from 'dotenv';
import {
  transcribeAudio,
  detectCompanyAndAsset,
  normalizeCompanyName,
  buildCompanyCode,
  generateProjectSheet,
} from './ai.js';
import {
  getSession,
  updateHistory,
  saveReport,
  clearSession,
  findOrCreateCompany,
  registerVisit,
  getCompanyVisits,
  searchAssets,
  getAllReports,
  getAllCompanies,
  getAllSessions,
  updateIntake,
} from './db.js';
import fs from 'fs';
import path from 'path';
import axios from 'axios';

dotenv.config();

const bot = new Telegraf(process.env.TELEGRAM_BOT_TOKEN);
const PROGRAMMER_CHAT_ID = process.env.PROGRAMMER_CHAT_ID;
const DEVELOPER_IDS = new Set((process.env.DEVELOPER_IDS || '').split(',').map((value) => value.trim()).filter(Boolean));
const SALES_IDS = new Set((process.env.SALES_IDS || '').split(',').map((value) => value.trim()).filter(Boolean));

const tempDir = './temp';
if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir);

const STEP_ORDER = ['company', 'project_type', 'business_goal', 'infra', 'payments', 'data_load', 'scale', 'urgency', 'confirm'];
const TOTAL_STEPS = 8;
const SELLER_FIELD_LABELS = {
  company_name: 'EMPRESA',
  project_type: 'TIPO_PROYECTO',
  business_goal: 'OBJETIVO_COMERCIAL',
  infra: 'WEB_DOMINIO',
  payments: 'PAGOS',
  data_load: 'CARGA_DE_DATOS',
  scale: 'ESCALA',
  urgency: 'URGENCIA',
};
const CORRECTION_OPTIONS = {
  1: { step: 'company', label: 'Empresa' },
  2: { step: 'project_type', label: 'Tipo de proyecto' },
  3: { step: 'business_goal', label: 'Objetivo comercial' },
  4: { step: 'infra', label: 'Página web y dominio' },
  5: { step: 'payments', label: 'Pagos' },
  6: { step: 'data_load', label: 'Carga de datos' },
  7: { step: 'scale', label: 'Escala' },
  8: { step: 'urgency', label: 'Urgencia' },
  9: { step: 'send', label: 'Enviar ficha' },
};

const isDev = (ctx) => DEVELOPER_IDS.has(String(ctx.from.id));
const isSales = (ctx) => SALES_IDS.size === 0 || SALES_IDS.has(String(ctx.from.id));

async function guardAuthorizedSales(ctx) {
  if (isSales(ctx)) return true;
  await ctx.reply('Tu usuario no esta habilitado para ventas. Envia tu ID de Telegram al administrador para activarte.');
  return false;
}

function normalizeComparable(text = '') {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();
}

function normalizeEnumValue(text = '') {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/_+/g, '_');
}

function normalizeFreeTextAnswer(text = '') {
  return text
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}

function isUnknownAnswer(text = '') {
  const normalized = normalizeComparable(text);
  return ['no se', 'nose', 'no sabe', 'sin dato', 'pendiente', 'no definido'].includes(normalized);
}

function isGreetingOnly(text = '') {
  const normalized = normalizeComparable(text).replace(/[!¡.]+/g, '');
  return [
    'hola',
    'buen dia',
    'buenos dias',
    'buenas tardes',
    'buenas noches',
    'que tal',
    'como estas',
    'hi',
    'hello',
  ].includes(normalized);
}

function getNextStep(currentStep) {
  const currentIndex = STEP_ORDER.indexOf(currentStep);
  if (currentIndex === -1 || currentIndex === STEP_ORDER.length - 1) return 'confirm';
  return STEP_ORDER[currentIndex + 1];
}

function isIntakeComplete(intake) {
  return Boolean(
    intake.company_name &&
    intake.project_type &&
    intake.business_goal &&
    intake.infra &&
    intake.payments &&
    intake.data_load &&
    intake.scale &&
    intake.urgency
  );
}

function buildStepPrompt(step, intake) {
  switch (step) {
    case 'company':
      return [
        'Paso 1 de 8. ¿Cual es el nombre de la empresa cliente?',
        'Ejemplo: Ferreteria Lopez',
      ].join('\n');
    case 'project_type':
      return [
        `Paso 2 de 8. Ya registre la empresa como ${intake.company_name}.`,
        '¿Que quiere construir o mejorar el cliente?',
        'Ejemplos: landing, catalogo, ecommerce, sistema interno, reservas, web institucional.',
      ].join('\n');
    case 'business_goal':
      return [
        'Paso 3 de 8. ¿Para que quiere esto el cliente?',
        'Ejemplos: vender online, mostrar productos, captar leads, automatizar pedidos, mejorar imagen.',
      ].join('\n');
    case 'infra':
      return [
        'Paso 4 de 8. ¿El cliente ya tiene pagina web?',
        'Si tiene, ¿usa dominio .com, .bo u otro dominio?',
        'Ejemplos: tiene web con .com, tiene dominio .bo pero no pagina activa, no tiene web, no sabe.',
      ].join('\n');
    case 'payments':
      return [
        'Paso 5 de 8. ¿Como quiere cobrar?',
        'Ejemplos: QR Simple, Libelula, PagosNet, transferencia, solo WhatsApp, no definido.',
      ].join('\n');
    case 'data_load':
      return [
        'Paso 6 de 8. ¿Quien cargara los productos, servicios o contenido inicial?',
        'Ejemplos: cliente entrega Excel, cliente lo sube, Nucleo digitaliza y carga, no esta definido.',
      ].join('\n');
    case 'scale':
      return [
        'Paso 7 de 8. ¿Que volumen espera el cliente?',
        'Ejemplos: 50 visitas por dia, 200 pedidos por semana, trafico bajo al inicio, NO SE.',
      ].join('\n');
    case 'urgency':
      return [
        'Paso 8 de 8. ¿Para cuando lo quiere y que tan urgente es?',
        'Ejemplos: en 2 semanas, este mes, urgente, sin fecha clara.',
      ].join('\n');
    case 'confirm':
      return buildConfirmationPrompt(intake);
    default:
      return 'Seguimos con el relevamiento.';
  }
}

function buildSummary(intake) {
  return [
    'Resumen del proyecto:',
    '',
    `EMPRESA: ${intake.company_name || 'PENDIENTE'}`,
    `CODIGO: ${intake.company_code || 'PENDIENTE'}`,
    `TIPO: ${intake.project_type || 'PENDIENTE'}`,
    `OBJETIVO: ${intake.business_goal || 'PENDIENTE'}`,
    `WEB_DOMINIO: ${intake.infra || 'PENDIENTE'}`,
    `PAGOS: ${intake.payments || 'PENDIENTE'}`,
    `CARGA_DATOS: ${intake.data_load || 'PENDIENTE'}`,
    `ESCALA: ${intake.scale || 'PENDIENTE'}`,
    `URGENCIA: ${intake.urgency || 'PENDIENTE'}`,
  ].join('\n');
}

function buildConfirmationPrompt(intake) {
  return [
    buildSummary(intake),
    '',
    '¿Que quieres hacer?',
    '1. Corregir empresa',
    '2. Corregir tipo de proyecto',
    '3. Corregir objetivo comercial',
    '4. Corregir pagina web y dominio',
    '5. Corregir pagos',
    '6. Corregir carga de datos',
    '7. Corregir escala',
    '8. Corregir urgencia',
    '9. Enviar ficha al equipo',
    '',
    'Responde solo con el numero.',
  ].join('\n');
}

function buildCorrectionPrompt(step) {
  const prompts = {
    company: [
      '¿Cual es el nombre correcto de la empresa o cliente?',
      'Ejemplo: Flow Bolivia',
    ],
    project_type: [
      '¿Cual es el tipo de proyecto correcto?',
      'Ejemplo: ecommerce para vender productos por internet',
    ],
    business_goal: [
      '¿Cual es el objetivo comercial correcto?',
      'Ejemplo: captar clientes y recibir pedidos por WhatsApp',
    ],
    infra: [
      '¿Cual es el dato correcto de pagina web y dominio?',
      'Ejemplo: tiene dominio .bo pero no pagina activa',
    ],
    payments: [
      '¿Cual es el dato correcto de pagos?',
      'Ejemplo: QR Simple y transferencia bancaria',
    ],
    data_load: [
      '¿Cual es el dato correcto de carga de datos?',
      'Ejemplo: el cliente entregara un Excel y Nucleo hara la carga inicial',
    ],
    scale: [
      '¿Cual es la escala correcta?',
      'Ejemplo: esperan 200 visitas por dia al inicio',
    ],
    urgency: [
      '¿Cual es la urgencia correcta?',
      'Ejemplo: urgente, lo necesitan en dos semanas',
    ],
  };

  return (prompts[step] || ['¿Cual es el nuevo valor?']).join('\n');
}

function parseConfirmMenuSelection(text = '') {
  const normalized = normalizeComparable(text);
  if (/^(si|si enviar|enviar|confirmo|confirmar)$/.test(normalized)) return CORRECTION_OPTIONS[9];

  const match = normalized.match(/^([1-9])$/);
  if (!match) return null;
  return CORRECTION_OPTIONS[Number(match[1])] || null;
}

function getCorrectionStep(step = '') {
  if (!step.startsWith('correct:')) return null;

  const correctionStep = step.replace('correct:', '');
  if (!STEP_ORDER.includes(correctionStep) || correctionStep === 'confirm') return null;
  return correctionStep;
}

function parseProjectType(text) {
  if (isUnknownAnswer(text)) return 'NO_DEFINIDO';
  return normalizeFreeTextAnswer(text) || null;
}

function parseBusinessGoal(text) {
  if (isUnknownAnswer(text)) return 'NO_DEFINIDO';
  return normalizeFreeTextAnswer(text) || null;
}

function parseInfra(text) {
  if (isUnknownAnswer(text)) return 'PENDIENTE';
  return normalizeFreeTextAnswer(text) || null;
}

function parsePayments(text) {
  if (isUnknownAnswer(text)) return 'NO_DEFINIDO';
  return normalizeFreeTextAnswer(text) || null;
}

function parseDataLoad(text) {
  if (isUnknownAnswer(text)) return 'PENDIENTE';
  return normalizeFreeTextAnswer(text) || null;
}

function parseScale(text) {
  if (isUnknownAnswer(text)) return 'PENDIENTE';
  return normalizeFreeTextAnswer(text) || null;
}

function parseUrgency(text) {
  if (isUnknownAnswer(text)) return 'SIN_FECHA';
  return normalizeFreeTextAnswer(text) || null;
}

function parseStepAnswer(step, text, session, intent) {
  switch (step) {
    case 'company': {
      if (isUnknownAnswer(text) || isGreetingOnly(text)) return null;
      const companyName = normalizeCompanyName(intent.company || text);
      if (!companyName) return null;
      return {
        company_name: companyName,
        company_code: buildCompanyCode(companyName),
      };
    }
    case 'project_type':
      return { project_type: parseProjectType(text) };
    case 'business_goal':
      return { business_goal: parseBusinessGoal(text) };
    case 'infra':
      return { infra: parseInfra(text) };
    case 'payments':
      return { payments: parsePayments(text) };
    case 'data_load':
      return { data_load: parseDataLoad(text) };
    case 'scale':
      return { scale: parseScale(text) };
    case 'urgency':
      return { urgency: parseUrgency(text) };
    default:
      return null;
  }
}

function buildCaptureMessage(step, value, intake) {
  if (step === 'company') {
    return [
      `Perfecto. Registrare la empresa como ${intake.company_name}.`,
      `Codigo interno: ${intake.company_code}.`,
    ].join('\n');
  }
  const label = SELLER_FIELD_LABELS[Object.keys(value)[0]] || 'DATO';
  const capturedValue = Object.values(value)[0];
  return `${label} registrado: ${capturedValue}`;
}

async function handleAssetQuery(ctx, assetQuery) {
  const results = searchAssets(assetQuery);
  if (results.length === 0) {
    await ctx.reply(`No encontre material con "${assetQuery}". Pidele al equipo que lo suba.`);
    return true;
  }

  for (const asset of results.slice(0, 3)) {
    const caption = `${asset.name}${asset.description ? `\n${asset.description}` : ''}`;
    if (asset.file_type && asset.file_type.startsWith('image/')) {
      await ctx.replyWithPhoto({ source: asset.file_path }, { caption });
    } else {
      await ctx.replyWithDocument({ source: asset.file_path }, { caption });
    }
  }

  return true;
}

async function sendPreviousVisitsHint(ctx, companyName) {
  const previousVisits = getCompanyVisits(companyName);
  if (previousVisits.length === 0) return;

  const lines = previousVisits.slice(0, 3).map((visit) => {
    const date = new Date(visit.visited_at).toLocaleDateString('es-BO');
    return `- ${visit.vendor_name} (${date})${visit.summary ? `: ${visit.summary}` : ''}`;
  });

  await ctx.reply(`Ojo: ya existen visitas previas para ${companyName}.\n${lines.join('\n')}`);
}

async function finalizeProject(ctx, session, userName) {
  const intake = session.intake;
  const reportText = await generateProjectSheet(intake, userName);

  if (intake.company_name) {
    const company = findOrCreateCompany(intake.company_name);
    registerVisit({
      companyId: company.id,
      vendorId: session.user_id,
      vendorName: userName,
      summary: buildSummary(intake).slice(0, 200),
    });
  }

  if (PROGRAMMER_CHAT_ID) {
    await bot.telegram.sendMessage(PROGRAMMER_CHAT_ID, reportText);
  }

  saveReport({
    vendor: userName,
    business: intake.company_name || 'Sin detectar',
    content: reportText,
  });

  updateHistory(session.user_id, { role: 'assistant', content: reportText });
  await ctx.reply('✅ Ficha enviada al equipo. Excelente trabajo.');
  clearSession(session.user_id);
}

// ─── START ────────────────────────────────────────────────────────────────────

bot.start((ctx) => {
  if (isDev(ctx)) {
    ctx.reply(
      '🛠 *Panel de Desarrollador — Núcleo*\n\n' +
      'Comandos disponibles:\n\n' +
      '📋 /sesiones — Ver sesiones activas\n' +
      '📄 /reportes — Últimos reportes generados\n' +
      '🏢 /empresas — Empresas visitadas\n' +
      '📊 /stats — Resumen general\n\n' +
      '_Solo visible para el equipo de desarrollo._',
      { parse_mode: 'Markdown' }
    );
    return;
  }

  if (!isSales(ctx)) {
    ctx.reply('Tu usuario no esta habilitado para ventas. Envia tu ID de Telegram al administrador para activarte.');
    return;
  }

  clearSession(String(ctx.from.id));
  ctx.reply(
    'Hola, soy Núcleo.\n' +
    'Te voy a guiar paso a paso para registrar el proyecto del cliente.\n\n' +
    buildStepPrompt('company', {})
  );
});

// ─── COMANDOS DEV ─────────────────────────────────────────────────────────────

bot.command('sesiones', (ctx) => {
  if (!isDev(ctx)) return;
  const sessions = getAllSessions();
  if (sessions.length === 0) return ctx.reply('No hay sesiones activas.');

  const lines = sessions.map((session) => {
    const done = ['infra', 'pagos', 'carga', 'escala'].filter((key) => session.pillars[key]).length;
    return `👤 *${session.user_name || 'Agente'}* — ${done}/4 pilares`;
  });
  ctx.reply(`📋 *Sesiones activas (${sessions.length})*\n\n${lines.join('\n')}`, { parse_mode: 'Markdown' });
});

bot.command('reportes', (ctx) => {
  if (!isDev(ctx)) return;
  const reports = getAllReports().slice(0, 5);
  if (reports.length === 0) return ctx.reply('No hay reportes aún.');

  const lines = reports.map((report) => {
    const fecha = new Date(report.created_at).toLocaleDateString('es-BO');
    return `• *${report.vendor}* → ${report.business || 'sin empresa'} (${fecha})`;
  });
  ctx.reply(`📄 *Últimos reportes*\n\n${lines.join('\n')}`, { parse_mode: 'Markdown' });
});

bot.command('empresas', (ctx) => {
  if (!isDev(ctx)) return;
  const companies = getAllCompanies().slice(0, 10);
  if (companies.length === 0) return ctx.reply('No hay empresas registradas.');

  const lines = companies.map((company) => `🏢 *${company.name}* — ${company.visit_count} visita${company.visit_count !== 1 ? 's' : ''}`);
  ctx.reply(`🏢 *Empresas visitadas*\n\n${lines.join('\n')}`, { parse_mode: 'Markdown' });
});

bot.command('stats', (ctx) => {
  if (!isDev(ctx)) return;
  const reports = getAllReports();
  const companies = getAllCompanies();
  const sessions = getAllSessions();
  const agents = new Set(reports.map((report) => report.vendor)).size;

  ctx.reply(
    `📊 *Resumen Núcleo*\n\n` +
    `• Sesiones activas: *${sessions.length}*\n` +
    `• Reportes generados: *${reports.length}*\n` +
    `• Empresas visitadas: *${companies.length}*\n` +
    `• Agentes activos: *${agents}*`,
    { parse_mode: 'Markdown' }
  );
});

// ─── MENSAJES DE VENTAS ───────────────────────────────────────────────────────

export async function handleSalesMessage(ctx, userText) {
  const userId = String(ctx.from.id);
  const userName = ctx.from.first_name || 'Agente';

  try {
    let session = getSession(userId, userName);
    const intake = session.intake;
    updateHistory(userId, { role: 'user', content: userText });

    if (intake.step === 'company' && isGreetingOnly(userText)) {
      const greetingText = [
        'Hola. Vamos paso a paso para registrar el proyecto del cliente.',
        '',
        buildStepPrompt('company', intake),
      ].join('\n');
      updateHistory(userId, { role: 'assistant', content: greetingText });
      await ctx.reply(greetingText);
      return;
    }

    const correctionStep = getCorrectionStep(intake.step);
    if (correctionStep) {
      const corrected = parseStepAnswer(correctionStep, userText, session, { company: userText, asset: null });
      const cleanedValue = corrected && Object.values(corrected)[0];

      if (!corrected || !cleanedValue) {
        const clarification = [
          'No pude tomar ese cambio con seguridad.',
          '',
          buildCorrectionPrompt(correctionStep),
        ].join('\n');
        updateHistory(userId, { role: 'assistant', content: clarification });
        await ctx.reply(clarification);
        return;
      }

      updateIntake(userId, {
        ...corrected,
        confirmation_ready: isIntakeComplete({ ...intake, ...corrected }),
        step: 'confirm',
      });
      session = getSession(userId, userName);

      const fieldLabel = SELLER_FIELD_LABELS[Object.keys(corrected)[0]] || 'el campo indicado';
      await ctx.reply(`Actualice ${fieldLabel}.`);
      const confirmationText = buildConfirmationPrompt(session.intake);
      updateHistory(userId, { role: 'assistant', content: confirmationText });
      await ctx.reply(confirmationText);
      return;
    }

    if (intake.step === 'confirm') {
      const selection = parseConfirmMenuSelection(userText);

      if (selection?.step === 'send') {
        await finalizeProject(ctx, session, userName);
        return;
      }

      if (selection?.step) {
        updateIntake(userId, { step: `correct:${selection.step}` });
        const correctionText = [
          `Vamos a corregir: ${selection.label}.`,
          '',
          buildCorrectionPrompt(selection.step),
        ].join('\n');
        updateHistory(userId, { role: 'assistant', content: correctionText });
        await ctx.reply(correctionText);
        return;
      }

      const helpText = [
        'En este paso responde con un numero del 1 al 9.',
        '',
        buildConfirmationPrompt(intake),
      ].join('\n');
      updateHistory(userId, { role: 'assistant', content: helpText });
      await ctx.reply(helpText);
      return;
    }

    const intent = await detectCompanyAndAsset(userText);

    if (intent.asset) {
      const handled = await handleAssetQuery(ctx, intent.asset);
      if (handled) return;
    }

    const parsed = parseStepAnswer(intake.step, userText, session, intent);
    const parsedValue = parsed && Object.values(parsed)[0];

    if (!parsed || !parsedValue) {
      const clarification = [
        'No pude tomar ese dato con seguridad.',
        '',
        buildStepPrompt(intake.step, intake),
      ].join('\n');
      updateHistory(userId, { role: 'assistant', content: clarification });
      await ctx.reply(clarification);
      return;
    }

    const nextStep = getNextStep(intake.step);
    const nextIntake = updateIntake(userId, {
      ...parsed,
      step: nextStep,
      confirmation_ready: nextStep === 'confirm',
    });
    session = getSession(userId, userName);

    const captureMessage = buildCaptureMessage(intake.step, parsed, nextIntake);
    await ctx.reply(captureMessage);

    if (intake.step === 'company' && nextIntake.company_name) {
      await sendPreviousVisitsHint(ctx, nextIntake.company_name);
    }

    const readyForConfirm = isIntakeComplete(nextIntake);
    if (readyForConfirm && nextStep === 'confirm') {
      updateIntake(userId, { step: 'confirm', confirmation_ready: true });
      session = getSession(userId, userName);
      const confirmationText = buildConfirmationPrompt(session.intake);
      updateHistory(userId, { role: 'assistant', content: confirmationText });
      await ctx.reply(confirmationText);
      return;
    }

    const questionText = buildStepPrompt(nextStep, nextIntake);
    updateHistory(userId, { role: 'assistant', content: questionText });
    await ctx.reply(questionText);
  } catch (error) {
    console.error(error);
    await ctx.reply(
      '⚠️ Hubo un problema al procesar el mensaje.\n\n' +
      'Para no frenarnos, responde en este formato:\n' +
      'EMPRESA: NOMBRE DEL CLIENTE\n' +
      'y yo retomo el cuestionario desde ahi.'
    );
  }
}

bot.on(message('text'), async (ctx) => {
  if (isDev(ctx)) return;
  if (!await guardAuthorizedSales(ctx)) return;
  await handleSalesMessage(ctx, ctx.message.text);
});

bot.on(message('voice'), async (ctx) => {
  if (isDev(ctx)) return;
  if (!await guardAuthorizedSales(ctx)) return;
  const fileId = ctx.message.voice.file_id;

  try {
    await ctx.reply('🎤 Procesando tu nota de voz...');
    const fileLink = await ctx.telegram.getFileLink(fileId);
    const audioPath = path.join(tempDir, `${fileId}.ogg`);
    const response = await axios({ method: 'GET', url: fileLink.href, responseType: 'stream' });
    const writer = fs.createWriteStream(audioPath);
    response.data.pipe(writer);
    await new Promise((resolve, reject) => {
      writer.on('finish', resolve);
      writer.on('error', reject);
    });
    const transcription = await transcribeAudio(audioPath);
    await ctx.reply(`📝 Transcripción: "${transcription}"`);
    fs.unlinkSync(audioPath);
    await handleSalesMessage(ctx, transcription);
  } catch (error) {
    console.error(error);
    await ctx.reply('⚠️ Error al procesar audio.');
  }
});

export function startBot() {
  bot.catch((error, ctx) => {
    console.error('❌ Error manejando update de Telegram:', {
      userId: ctx?.from?.id,
      username: ctx?.from?.username,
      message: error?.message,
    });
  });

  return bot.launch()
    .then(async () => {
      const me = await bot.telegram.getMe();
      console.log(`🤖 Bot de Núcleo conectado como @${me.username || me.first_name}`);
      return me;
    })
    .catch((error) => {
      const message = error?.code === 'EACCES'
        ? 'No se pudo conectar a api.telegram.org. Revisa firewall, antivirus, proxy o bloqueo de red.'
        : `No se pudo iniciar el bot de Telegram: ${error?.message || 'Error desconocido'}`;

      console.error('❌', message);
      throw error;
    });
}

process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));
