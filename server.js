const express = require('express');
const cors = require('cors');
const fetch = require('node-fetch');

const app = express();
app.use(cors());
app.use(express.json());

const GEMINI_KEY = process.env.GEMINI_KEY;
const TG_TOKEN   = process.env.TG_TOKEN;
const TG_CID     = process.env.TG_CID;

// ── Health check ──────────────────────────────────────────────
app.get('/', (req, res) => res.json({ status: 'Café Fam backend live ☕' }));

// ── Chat endpoint ─────────────────────────────────────────────
app.post('/api/chat', async (req, res) => {
  try {
    const { system, messages } = req.body;

    // Build Gemini contents array
    const contents = messages.map(m => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }]
    }));

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_KEY}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          system_instruction: { parts: [{ text: system }] },
          contents,
          generationConfig: { temperature: 0.7, maxOutputTokens: 1024 }
        })
      }
    );

    if (!response.ok) {
      const err = await response.text();
      return res.status(response.status).json({ error: { message: 'Gemini error: ' + err } });
    }

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || 'Sorry, try again 🙏';

    // Return in same shape as Anthropic so frontend works unchanged
    res.json({ content: [{ text }] });

  } catch (e) {
    console.error('Chat error:', e);
    res.status(500).json({ error: { message: 'Server error' } });
  }
});

// ── Telegram endpoint ─────────────────────────────────────────
app.post('/api/telegram', async (req, res) => {
  try {
    const { message } = req.body;
    if (!TG_TOKEN || !TG_CID) return res.json({ ok: false, reason: 'TG not configured' });

    await fetch(`https://api.telegram.org/bot${TG_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: TG_CID, text: message })
    });

    res.json({ ok: true });
  } catch (e) {
    console.error('Telegram error:', e);
    res.status(500).json({ ok: false });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Café Fam backend running on port ${PORT}`));
