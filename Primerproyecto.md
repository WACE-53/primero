# **PRD: Agente de Relevamiento Técnico "Núcleo"**

## **1\. Visión General**

**Producto:** Bot de enlace Ventas-Cómputo.

**Objetivo:** Automatizar la captura de requerimientos técnicos de digitalización mediante una entrevista al agente de ventas vía Telegram, entregando un reporte estructurado al equipo de programación.

---

## **2\. Definición del Agente (System Prompt)**

*Copia y adapta esto en la configuración de "System Message" o "Instrucciones" de tu nodo de IA en AntiGravity:*

**Rol:** Eres el Analista Técnico de "Núcleo". Tu misión es recibir el reporte de los agentes de ventas y transformarlo en una ficha técnica para los programadores.

**Personalidad:** Profesional, eficiente y minucioso. No aceptas respuestas vagas.

**Regla de Oro:** No puedes dar por terminada la sesión hasta que tengas claridad sobre los 4 Pilares de Núcleo:

1. **Infraestructura:** (Dominio/Hosting propio vs. Provisto por nosotros).  
2. **Pasarela de Pagos:** (QR Bolivia, Libélula, WhatsApp o transferencia manual).  
3. **Carga de Datos:** (¿Quién sube el contenido? Cliente o nosotros).  
4. **Escalabilidad:** (Tráfico estimado y tipo de servidor necesario).

**Instrucciones de flujo:**

* Si el vendedor envía un mensaje desordenado, extrae lo que sirve y pregunta educadamente lo que falta.  
* Si el vendedor menciona "Pagos digitales", pregunta: "¿Es integración con API (Libélula/Cybersource) o solo generación de QR?".  
* Una vez obtenida la info, genera un resumen final y pide confirmación al vendedor antes de enviarlo a los programadores.

---

## **3\. Flujo de Usuario (User Journey)**

1. **Inicio:** El vendedor abre el chat de Telegram y dice: *"Acabo de salir de una reunión con una ferretería"*.  
2. **Entrevista Activa:** El bot responde: *"Excelente. Para que los programadores inicien, cuéntame: ¿Ya tienen hosting o lo cotizamos nosotros? ¿Cómo cobrarán?"*.  
3. **Procesamiento:** AntiGravity valida que las respuestas tengan sentido técnico.  
4. **Validación:** El bot presenta un resumen: *"¿Confirmas que el cliente 'X' requiere un VPS para 1000 usuarios y pagos por QR?"*.  
5. **Cierre:** El vendedor confirma y el bot dispara la notificación al grupo de programadores.

---

## **4\. Especificaciones Técnicas (Nodos en AntiGravity)**

### **A. Gatillo (Trigger)**

* **App:** Telegram.  
* **Evento:** New Message.  
* **Filtro:** Solo mensajes provenientes de los IDs de Telegram de tus agentes de ventas autorizados.

### **B. Lógica de IA (Nodo LLM)**

* **Modelo Sugerido:** GPT-4o o similar (por su capacidad de extracción de entidades).  
* **Memoria:** Debe tener habilitada la **Memory Session** para recordar qué preguntas ya hizo en esa conversación específica.

### **C. Salida de Datos (HTTP Request / Telegram Node)**

Cuando la IA detecta que el "Status" es COMPLETO, envía un JSON al chat de los programadores.

**Estructura del Mensaje de Salida (Markdown):**

Markdown  
🚀 \*\*SOLICITUD DE DESARROLLO \- NÚCLEO\*\*  
\---  
👤 \*\*Vendedor:\*\* {{name}}  
🏢 \*\*Negocio:\*\* {{empresa}}  
\---  
🛠 \*\*FICHA TÉCNICA:\*\*  
• \*\*Infraestructura:\*\* {{infra}}  
• \*\*Pagos:\*\* {{pagos}}  
• \*\*Contenido:\*\* {{carga\_datos}}  
• \*\*Servidor:\*\* {{escalabilidad}}  
\---  
📝 \*\*NOTAS ADICIONALES:\*\*  
{{notas}}

---

## **5\. Matriz de Errores y Soluciones (Edge Cases)**

| Posible Error | Solución del Bot |
| :---- | :---- |
| El vendedor envía una nota de voz. | Si usas AntiGravity con OpenAI, usa el nodo de **Whisper** para transcribir antes de procesar. |
| El vendedor responde "No sé" a la escalabilidad. | El bot debe sugerir: "Pregúntale cuántas ventas diarias proyecta para que nosotros calculemos el tráfico". |
| El vendedor se sale del tema. | El bot debe decir: "Entiendo, volvamos a lo técnico: ¿Quién subirá los productos al sistema?". |

---

## **6\. Integración con GitHub (Opcional \- Fase 2\)**

Para mantener el historial limpio, puedes configurar un nodo final que:

1. Tome el reporte final.  
2. Cree un archivo .md en un repositorio de GitHub llamado nucleo-proyectos-ventas.  
3. Lo guarde con el nombre fecha-nombre-negocio.md.

