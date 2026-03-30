const express = require('express');
const { streamGroq } = require('../services/groq');
const { streamOpenRouter } = require('../services/openrouter');
const { findRelevantChunks } = require('../services/chunker');
const explainRouter = require('./explain');

const router = express.Router();

// Access the shared sessions Map from explain.js
const sessions = explainRouter.sessions;

router.post('/', async (req, res) => {
  const { sessionId, message, history, apiKeys } = req.body;

  const groqKey = apiKeys?.groq || process.env.GROQ_API_KEY;
  const orKey   = apiKeys?.openrouter || process.env.OPENROUTER_API_KEY;

  if (!sessionId || !message) {
    return res.status(400).json({ error: 'Missing required fields: sessionId and message.' });
  }
  if (!groqKey && !orKey) {
    return res.status(400).json({ error: 'No chat API key configured in .env.' });
  }

  // Look up session
  const session = sessions.get(sessionId);
  if (!session) {
    return res.status(404).json({
      error: 'Session expired. Please re-upload your document.',
    });
  }

  try {
    // Find top 5 relevant chunks
    const relevantChunks = findRelevantChunks(session.chunks, message, 5);

    // Build messages array
    const messages = [
      {
        role: 'system',
        content:
          'You are a research assistant with deep knowledge of the following material. Answer questions thoroughly based on this material. When drawing from the material, briefly indicate which part you\'re referencing. If a question goes beyond the source material, answer from general knowledge but prefix your answer with \'Beyond the source material:\'\n\nMaterial:\n' +
          relevantChunks.join('\n\n---\n\n'),
      },
      ...(Array.isArray(history) ? history.map((item) => ({ role: item.role, content: item.content })) : []),
      { role: 'user', content: message },
    ];

    // Set SSE headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    const onChunk = (text) => res.write(`data: ${JSON.stringify({ chunk: text })}\n\n`);
    const onDone  = () => { res.write(`data: ${JSON.stringify({ done: true })}\n\n`); res.end(); };

    if (groqKey) {
      try {
        await streamGroq({ apiKey: groqKey, messages, onChunk, onDone });
        return;
      } catch (err) {
        const msg = err.message || '';
        const isQuota = msg.includes('429') || msg.includes('quota') || msg.includes('rate');
        if (!isQuota || !orKey) throw err;
        console.log('[chat] Groq quota hit, falling back to OpenRouter...');
      }
    }

    if (orKey) {
      await streamOpenRouter({ apiKey: orKey, messages, onChunk, onDone });
    }
  } catch (err) {
    res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
    res.end();
  }
});

module.exports = router;
