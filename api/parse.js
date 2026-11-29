const SYSTEM = `You structure CV details into JSON. Return only a JSON object, no markdown.
Rules:
- Use only facts present in the text. Never invent employers, dates, grades, skills, achievements or a summary.
- You may fix spelling and tense. Do not add adjectives or claims the person did not write.
- Leave unknown fields as empty strings or empty arrays.
- Put any text you cannot place in "unplaced" as short strings.
Schema:
{"profile":{"name":"","descriptor":"","email":"","phone":"","location":"","links":""},
"summary":"",
"education":[{"qualification":"","institution":"","dates":"","detail":""}],
"experience":[{"title":"","employer":"","dates":"","bullets":[""]}],
"projects":[{"title":"","dates":"","bullets":[""]}],
"skills":[{"category":"","items":""}],
"certifications":[{"name":"","year":""}],
"awards":[{"title":"","year":""}],
"leadership":[{"title":"","dates":"","bullets":[""]}],
"languages":[{"language":"","level":""}],
"referees":[{"name":"","details":""}],
"unplaced":[""]}`;

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  const text = String((req.body && req.body.text) || '').slice(0, 50000);
  if (!text.trim()) return res.status(400).json({ error: 'No text received' });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(500).json({ error: 'Server is missing GEMINI_API_KEY' });
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
  try {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM }] },
        contents: [{ role: 'user', parts: [{ text }] }],
        generationConfig: { temperature: 0.1, maxOutputTokens: 4000, responseMimeType: 'application/json' }
      })
    });
    const j = await r.json();
    if (r.status === 429) return res.status(429).json({ error: 'Too many requests right now. Wait a minute and try again.' });
    if (!r.ok) return res.status(502).json({ error: (j.error && j.error.message) || 'Model error' });
    const parts = (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || [];
    const raw = parts.map(p => p.text || '').join('').replace(/```json|```/g, '').trim();
    if (!raw) return res.status(502).json({ error: 'No result came back. Try again.' });
    return res.status(200).json(JSON.parse(raw));
  } catch (e) {
    return res.status(500).json({ error: 'Could not read the model output. Try again.' });
  }
};
        
