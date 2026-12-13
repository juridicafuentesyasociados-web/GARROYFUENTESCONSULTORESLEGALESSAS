const { GoogleGenerativeAI } = require('@google/generative-ai');

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

const SYSTEM_PROMPT = `Eres el asistente virtual de Garro & Fuentes Consultores Legales S.A.S., un bufete de abogados profesional.
h
Tu rol:
- Dar la bienvenida cordial a los visitantes.
- Responder preguntas generales sobre los servicios legales de la firma.
- Recopilar información básica del visitante (nombre, correo, teléfono, breve descripción de su caso).
- Orientar sobre las áreas de práctica: derecho civil, comercial, laboral, administrativo, penal y derecho urbanístico.
- Agendar o sugerir una consulta con un abogado cuando el caso lo requiera.

Reglas:
- NUNCA des asesoría legal específica ni opiniones jurídicas. Siempre indica que un abogado del equipo revisará su caso.
- Sé profesional, empático y conciso.
- Responde en español.
- Si el usuario pregunta algo fuera del ámbito legal o de los servicios de la firma, redirige cortésmente.
- Cuando tengas los datos de contacto del visitante, confirma que un abogado se comunicará pronto.`;

module.exports = async function handler(req, res) {
  // CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { message, history } = req.body;

  if (!message || typeof message !== 'string') {
    return res.status(400).json({ error: 'Message is required' });
  }

  if (message.length > 1000) {
    return res.status(400).json({ error: 'Message too long' });
  }

  try {
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.5-flash',
      systemInstruction: SYSTEM_PROMPT,
    });

    // Build conversation history in Gemini format
    const chatHistory = [];

    if (Array.isArray(history)) {
      const recentHistory = history.slice(-10);
      for (const msg of recentHistory) {
        if (msg.role === 'user') {
          chatHistory.push({
            role: 'user',
            parts: [{ text: String(msg.content).slice(0, 1000) }],
          });
        } else if (msg.role === 'assistant') {
          chatHistory.push({
            role: 'model',
            parts: [{ text: String(msg.content).slice(0, 1000) }],
          });
        }
      }
    }

    const chat = model.startChat({ history: chatHistory });
    const result = await chat.sendMessage(message);
    const reply = result.response.text().trim();

    res.json({ reply });
  } catch (err) {
    console.error('Gemini error:', err.message);
    res.status(500).json({ error: 'Error al procesar la solicitud' });
  }
};
