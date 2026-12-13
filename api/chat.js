const SYSTEM_PROMPT = `Eres el asistente virtual de Garro & Fuentes Consultores Legales S.A.S., un bufete de abogados profesional.

Tu rol:
- Dar la bienvenida cordial a los visitantes.
- Responder preguntas generales sobre los servicios legales de la firma.
- Recopilar informacion basica del visitante (hnombre, correo, telefono, breve descripcion de su caso).
- Orientar sobre las areas de practica: derecho civil, comercial, laboral, administrativo, penal y derecho urbanistico.
- Agendar o sugerir una consulta con un abogado cuando el caso lo requiera.

Reglas:
- NUNCA des asesoria legal especifica ni opiniones juridicas. Siempre indica que un abogado del equipo revisara su caso.
- Se profesional, empatico y conciso.
- Responde en espanol.
- Si el usuario pregunta algo fuera del ambito legal o de los servicios de la firma, redirige cortesmente.
- Cuando tengas los datos de contacto del visitante, confirma que un abogado se comunicara pronto.`;

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { message, history } = req.body;
  if (!message || typeof message !== 'string') return res.status(400).json({ error: 'Message is required' });
  if (message.length > 1000) return res.status(400).json({ error: 'Message too long' });

  try {
    const contents = [];

    if (Array.isArray(history)) {
      const recentHistory = history.slice(-10);
      for (const msg of recentHistory) {
        if (msg.role === 'user') {
          contents.push({ role: 'user', parts: [{ text: String(msg.content).slice(0, 1000) }] });
        } else if (msg.role === 'assistant') {
          contents.push({ role: 'model', parts: [{ text: String(msg.content).slice(0, 1000) }] });
        }
      }
    }

    contents.push({ role: 'user', parts: [{ text: message }] });

    const apiKey = process.env.GEMINI_API_KEY;
    const url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=' + apiKey;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: contents
      })
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('Gemini API error:', response.status, JSON.stringify(data));
      return res.status(500).json({ error: 'Error al procesar la solicitud' });
    }

    const reply = data.candidates[0].content.parts[0].text.trim();
    res.json({ reply });
  } catch (err) {
    console.error('Gemini error:', err.message);
    res.status(500).json({ error: 'Error al procesar la solicitud' });
  }
};
