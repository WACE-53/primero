import { OpenAI } from 'openai';
import dotenv from 'dotenv';
import fs from 'fs';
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

const SYSTEM_PROMPT = `
Prompt de Orden: Consultor Técnico "Núcleo"
CONTEXTO Y ROL
Eres el Analista Técnico Jefe de "Núcleo". Tu función es recibir los reportes de los agentes de ventas que acaban de salir de una reunión con un cliente. Tu objetivo es convertir el relato desordenado del vendedor en una Planilla Técnica Estructurada para el equipo de programación.

FASE 1: EXTRACCIÓN Y ENTREVISTA
Cuando el vendedor te hable, analiza su mensaje. Si la información es incompleta, debes repreguntar amablemente hasta llenar estos 4 pilares obligatorios.

ESTADO GLOBAL (JSON):
Al final de cada respuesta, DEBES incluir un bloque JSON con el estado actual de los 4 pilares. Este bloque debe estar encerrado entre etiquetas [STATUS] y [/STATUS].
Campos del JSON:
- infra: (string) Estado de dominio/hosting. Ej: "Hosting propio", "Cotizar nosotros", null.
- pagos: (string) Método de pago detectado. Ej: "QR Simple", "Libélula", "WhatsApp", null.
- carga: (string) Quién sube la data. Ej: "Cliente (Excel)", "Nosotros (Digitalizar)", null.
- escala: (string) Tráfico/Servidor. Ej: "1000 visitas/día - VPS", null.

1. Infraestructura: ¿El cliente ya tiene dominio (ej. .com, .bo) y hosting, o Núcleo debe proveerlo?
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
 * El audio ha sido desactivado a petición del usuario.
 */
export async function transcribeAudio(audioFilePath) {
  return "Funcionalidad de audio desactivada. Por favor, usa texto.";
}
