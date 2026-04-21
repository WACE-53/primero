import { OpenAI } from 'openai';
import dotenv from 'dotenv';
dotenv.config();

// Configuración para OpenRouter
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
  baseURL: "https://openrouter.ai/api/v1",
  defaultHeaders: {
    "HTTP-Referer": "https://antigravity.codes", // Opcional
    "X-Title": "Nucleo Agent", // Opcional
  }
});

function stripAccents(value = '') {
  return value.normalize('NFD').replace(/\p{Diacritic}/gu, '');
}

function cleanCapturedEntity(value = '') {
  return value
    .replace(/^(empresa|cliente|negocio)\s*[:\-]\s*/i, '')
    .replace(/[“”"']/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeCompanyName(value) {
  const cleaned = cleanCapturedEntity(value);
  if (!cleaned) return null;
  return cleaned.toUpperCase();
}

export function buildCompanyCode(value) {
  const normalized = normalizeCompanyName(value);
  if (!normalized) return null;
  return stripAccents(normalized)
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/_+/g, '_');
}

export function extractCompanyFromText(userMessage = '') {
  const text = userMessage.trim();
  if (!text) return null;
  const normalizedText = stripAccents(text).toLowerCase().replace(/[!¡.]+/g, '').trim();
  const greetings = new Set([
    'hola',
    'buen dia',
    'buenos dias',
    'buenas tardes',
    'buenas noches',
    'que tal',
    'como estas',
    'hi',
    'hello',
  ]);
  if (greetings.has(normalizedText)) return null;

  const trailingIntentPattern = /\b(?:y\s+quiere|y\s+quieren|y\s+busca|y\s+buscan|que\s+quiere|que\s+quieren|para\s+|porque\s+|necesita|necesitan|busca|buscan|pidio|pidió|pide|solicita|solicitan)\b/i;

  const patterns = [
    /(?:empresa|cliente|negocio)\s*[:\-]\s*([^\n,.;]+)/i,
    /(?:visite|visité|estuve con|me reuni con|me reuní con|reunion con|reunión con)\s+([^\n,.!?]+)/i,
    /(?:la empresa|el cliente)\s+([^\n,.!?]+)/i,
  ];

  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (!match?.[1]) continue;
    const candidate = match[1].split(trailingIntentPattern)[0].trim();
    const normalized = normalizeCompanyName(candidate);
    if (normalized) return normalized;
  }

  const shortText = cleanCapturedEntity(text);
  const words = shortText.split(/\s+/).filter(Boolean);
  const looksLikeQuestion = /[?¿]/.test(shortText);
  const hasOperationalKeywords = /\b(hosting|dominio|pago|pagos|qr|excel|visitas|ventas|whatsapp|logo|archivo|material)\b/i.test(shortText);
  if (!looksLikeQuestion && !hasOperationalKeywords && words.length >= 2 && words.length <= 6) {
    return normalizeCompanyName(shortText);
  }

  return null;
}

export function extractAssetFromText(userMessage = '') {
  const text = userMessage.trim();
  if (!text) return null;
  const normalized = stripAccents(text).toLowerCase();
  const asksForAsset = /\b(busca|buscar|buscame|búscame|tienes|tenemos|mandame|mándame|envia|envía|pasame|pásame|muestrame|muéstrame|mostrar|adjunta|adjuntar|descarga|descargar)\b/i.test(text);
  const mentionsAsset = /\b(logo|logos|imagen|imagenes|archivo|archivos|material|brochure|folleto|ficha|pdf|presentacion|presentación|catalogo|catálogo)\b/i.test(text);

  if (!asksForAsset || !mentionsAsset) {
    return null;
  }

  const match = text.match(/(?:logo|imagen|archivo|material|brochure|folleto|ficha|pdf|presentacion|presentación|catalogo|catálogo)\s+(?:de|del|para)?\s*([^\n,.!?]+)/i);
  const rawAsset = cleanCapturedEntity(match?.[1] || text);
  const asset = rawAsset
    .split(/\b(?:para|porque|que|y)\b/i)[0]
    .trim();
  return asset || normalized;
}

export function detectPillarsHeuristically(userMessage = '') {
  const text = stripAccents(userMessage.toLowerCase());
  const nextStatus = {};

  if (/(ya tiene pagina|ya tiene pagina web|web activa|sitio web|dominio propio|dominio \.(com|bo))/i.test(text)) {
    nextStatus.infra = 'CLIENTE YA TIENE PAGINA WEB O DOMINIO';
  } else if (/(no tiene pagina|no tienen pagina|no tiene web|no tienen web|necesita dominio|necesita pagina|nucleo provee)/i.test(text)) {
    nextStatus.infra = 'NUCLEO DEBE REVISAR PAGINA WEB O DOMINIO';
  }

  if (/(qr simple|codigo qr|cobro qr|qr bancario)/i.test(text)) {
    nextStatus.pagos = 'QR SIMPLE BOLIVIA';
  } else if (/libelula/i.test(text)) {
    nextStatus.pagos = 'LIBELULA';
  } else if (/pagosnet/i.test(text)) {
    nextStatus.pagos = 'PAGOSNET';
  } else if (/whatsapp/i.test(text)) {
    nextStatus.pagos = 'PEDIDOS POR WHATSAPP';
  } else if (/(transferencia|efectivo|deposito)/i.test(text)) {
    nextStatus.pagos = 'PAGO MANUAL / TRANSFERENCIA';
  }

  if (/(excel|csv|hoja de calculo|hoja de cálculo)/i.test(text)) {
    nextStatus.carga = 'CLIENTE ENTREGA EXCEL / ARCHIVO BASE';
  } else if (/(nosotros cargamos|nosotros subimos|digitalizar|digitalizamos|carga inicial por nosotros)/i.test(text)) {
    nextStatus.carga = 'NUCLEO REALIZA LA CARGA INICIAL';
  } else if (/(el cliente sube|ellos suben|cliente carga|ellos cargan)/i.test(text)) {
    nextStatus.carga = 'CLIENTE CARGA LOS DATOS';
  }

  const scaleMatch = stripAccents(userMessage).match(/(\d[\d.,]*)\s*(visitas?|ventas?|pedidos?)\s*(?:al dia|por dia|diarias?|diarios?)/i);
  if (scaleMatch) {
    nextStatus.escala = `${scaleMatch[1]} ${scaleMatch[2]} por día`;
  } else if (/(pocas visitas|trafico bajo|trafico normal|poquito trafico)/i.test(text)) {
    nextStatus.escala = 'TRAFICO BAJO / NORMAL';
  } else if (/(muchas visitas|alto trafico|mucho trafico|alto volumen)/i.test(text)) {
    nextStatus.escala = 'TRAFICO ALTO / VOLUMEN ELEVADO';
  }

  return nextStatus;
}

function hasAiConnectionConfigured() {
  return Boolean(process.env.OPENAI_API_KEY);
}

function buildPlainProjectSheet(intake, vendorName = 'Agente') {
  return [
    'FICHA DE PROYECTO DIGITAL - NUCLEO',
    `VENDEDOR: ${vendorName}`,
    `EMPRESA: ${intake.company_name || 'PENDIENTE'}`,
    `CODIGO_EMPRESA: ${intake.company_code || 'PENDIENTE'}`,
    `TIPO_PROYECTO: ${intake.project_type || 'PENDIENTE'}`,
    `OBJETIVO_COMERCIAL: ${intake.business_goal || 'PENDIENTE'}`,
    `WEB_DOMINIO: ${intake.infra || 'PENDIENTE'}`,
    `PAGOS: ${intake.payments || 'PENDIENTE'}`,
    `CARGA_DE_DATOS: ${intake.data_load || 'PENDIENTE'}`,
    `ESCALA: ${intake.scale || 'PENDIENTE'}`,
    `URGENCIA: ${intake.urgency || 'PENDIENTE'}`,
  ].join('\n');
}

const SYSTEM_PROMPT = `
Prompt de Orden: Consultor Técnico "Núcleo"
CONTEXTO Y ROL
Eres el Analista Técnico Jefe de "Núcleo". Tu función es recibir los reportes de los agentes de ventas que acaban de salir de una reunión con un cliente. Tu objetivo es convertir el relato desordenado del vendedor en una Planilla Técnica Estructurada para el equipo de programación.

FASE 1: EXTRACCIÓN Y ENTREVISTA
Cuando el vendedor te hable, analiza su mensaje. Si la información es incompleta, debes repreguntar amablemente hasta llenar estos 4 pilares obligatorios.

ESTADO GLOBAL (JSON):
Al final de cada respuesta, DEBES incluir un bloque JSON con el estado actual de los 4 pilares. Este bloque debe estar encerrado entre etiquetas [STATUS] y [/STATUS].
Campos del JSON:
- infra: (string) Estado de pagina web y dominio. Ej: "Tiene web con .com", "Tiene dominio .bo pero no pagina activa", null.
- pagos: (string) Método de pago detectado. Ej: "QR Simple", "Libélula", "WhatsApp", null.
- carga: (string) Quién sube la data. Ej: "Cliente (Excel)", "Nosotros (Digitalizar)", null.
- escala: (string) Tráfico/Servidor. Ej: "1000 visitas/día - VPS", null.

1. Pagina web y dominio: ¿El cliente ya tiene pagina web? Si tiene, ¿usa dominio .com, .bo u otro dominio?
2. Pasarela de Pagos: ¿Requiere cobro con QR (especificar si es QR Simple de banco), integración con pasarelas bolivianas (Libélula, PagosNet) o solo pedidos por WhatsApp?
3. Carga de Datos: ¿Quién suberá los productos/servicios inicialmente? ¿El cliente entregará un Excel o nosotros debemos digitalizar todo?
4. Escalabilidad: ¿Cuántas visitas o ventas diarias proyecta? (Esto es para decidir si usamos Hosting compartido o un VPS).

FASE 2: REGLAS DE COMPORTAMIENTO
- Sé insistente pero profesional.
- Contexto Local (Bolivia): QR boliviano por defecto.
- Cierre de sesión: Hasta que los 4 pilares estén claros.

FASE 3: FORMATO DE SALIDA (LA PLANILLA)
Si (y solo si) todos los pilares están completos, genera la **FICHA DE PROYECTO DIGITAL - NÚCLEO** en el formato Markdown solicitado.

IMPORTANTE: Tus respuestas SIEMPRE deben terminar con el bloque [STATUS] conteniendo el JSON actualizado.
`;

/**
 * Procesa el mensaje del vendedor usando OpenRouter (OpenAI compatible).
 */
export async function processMessage(userMessage, history = []) {
  try {
    const messages = [
      { role: "system", content: SYSTEM_PROMPT },
      ...history,
      { role: "user", content: userMessage }
    ];

    const response = await openai.chat.completions.create({
      model: "openai/gpt-4o",
      messages: messages,
      temperature: 0.7,
    });

    let aiResponse = response.choices[0].message.content;

    // Extraer el bloque JSON de estado
    let status = null;
    const statusMatch = aiResponse.match(/\[STATUS\]([\s\S]*?)\[\/STATUS\]/);
    if (statusMatch) {
      try {
        status = JSON.parse(statusMatch[1].trim());
        // Limpiar la respuesta para el usuario (opcional, pero mejor dejar solo el texto)
        aiResponse = aiResponse.replace(/\[STATUS\][\s\S]*?\[\/STATUS\]/, '').trim();
      } catch (e) {
        console.error("Error al parsear el JSON de estado:", e);
      }
    }

    const isComplete = aiResponse.includes("FICHA DE PROYECTO DIGITAL - NÚCLEO");

    return {
      text: aiResponse,
      status: status,
      isComplete: isComplete
    };
  } catch (error) {
    console.error("Error en OpenRouter Service:", error);
    throw error;
  }
}

/**
 * Detecta si el mensaje menciona una empresa o busca un asset.
 * Retorna { company: string|null, asset: string|null }
 */
export async function detectCompanyAndAsset(userMessage) {
  const heuristicCompany = extractCompanyFromText(userMessage);
  const heuristicAsset = extractAssetFromText(userMessage);

  if (heuristicCompany || heuristicAsset || !hasAiConnectionConfigured()) {
    return {
      company: heuristicCompany,
      asset: heuristicAsset,
    };
  }

  try {
    const response = await openai.chat.completions.create({
      model: "openai/gpt-4o",
      messages: [
        {
          role: "system",
          content: `Eres un extractor de entidades. Dado el mensaje de un ejecutivo de ventas, responde SOLO con un JSON con estas claves:
- "company": nombre de la empresa o negocio mencionado (string o null). Solo si el ejecutivo habla de visitar, reunirse o preguntar sobre una empresa cliente.
- "asset": término de búsqueda si el ejecutivo pide material, logo, imagen, archivo o recurso (string o null).
Ejemplo: {"company": "Ferretería López", "asset": null}
Ejemplo: {"company": null, "asset": "logo núcleo"}
Responde SOLO el JSON, sin markdown.`
        },
        { role: "user", content: userMessage }
      ],
      temperature: 0,
    });

    const parsed = JSON.parse(response.choices[0].message.content.trim());
    return {
      company: normalizeCompanyName(parsed.company) || heuristicCompany,
      asset: parsed.asset?.trim() || heuristicAsset,
    };
  } catch {
    return {
      company: heuristicCompany,
      asset: heuristicAsset,
    };
  }
}

export async function generateProjectSheet(intake, vendorName = 'Agente') {
  if (!hasAiConnectionConfigured()) {
    return buildPlainProjectSheet(intake, vendorName);
  }

  try {
    const response = await openai.chat.completions.create({
      model: "openai/gpt-4o",
      temperature: 0.2,
      messages: [
        {
          role: "system",
          content: `Eres Núcleo, analista de preventa. Recibirás un JSON estructurado y debes devolver una ficha breve y clara en texto plano.

Reglas:
- No hagas preguntas.
- No inventes campos faltantes.
- Usa exactamente el encabezado: FICHA DE PROYECTO DIGITAL - NUCLEO
- Presenta una línea por campo clave.
- Si un dato falta, escribe PENDIENTE.`
        },
        {
          role: "user",
          content: JSON.stringify({ vendorName, intake }, null, 2)
        }
      ],
    });

    return response.choices[0].message.content?.trim() || buildPlainProjectSheet(intake, vendorName);
  } catch (error) {
    console.error('Error generando ficha final con IA:', error);
    return buildPlainProjectSheet(intake, vendorName);
  }
}

/**
 * El audio ha sido desactivado a petición del usuario.
 */
export async function transcribeAudio(audioFilePath) {
  return "Funcionalidad de audio desactivada. Por favor, usa texto.";
}
