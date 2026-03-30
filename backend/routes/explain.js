const express = require('express');
const { v4: uuidv4 } = require('uuid');
const fetch = require('node-fetch');
const { streamGemini } = require('../services/gemini');
const { streamGroq } = require('../services/groq');
const { streamOpenRouter } = require('../services/openrouter');
const { buildExplanationPrompt } = require('../prompts/system-prompt');
const { chunkText } = require('../services/chunker');

const router = express.Router();
const sessions = new Map();

function isQuotaError(msg) {
  return msg.includes('429') || msg.includes('quota') || msg.includes('Too Many Requests') || msg.includes('rate');
}

router.post('/', async (req, res) => {
  const { inputType, content, apiKeys } = req.body;

  const geminiKey = apiKeys?.gemini || process.env.GEMINI_API_KEY;
  const groqKey   = apiKeys?.groq   || process.env.GROQ_API_KEY;
  const orKey     = apiKeys?.openrouter || process.env.OPENROUTER_API_KEY;

  if (!inputType || !content) {
    return res.status(400).json({ error: 'Missing required fields: inputType and content.' });
  }
  if (!geminiKey && !groqKey && !orKey) {
    return res.status(400).json({ error: 'No API keys configured in .env.' });
  }

  let finalContent = content;

  try {
    if (inputType === 'url') {
      const response = await fetch(content);
      const html = await response.text();
      finalContent = html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 50000);
    }

    const prompt = buildExplanationPrompt(finalContent, inputType);
    const sessionId = uuidv4();

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.write(`data: ${JSON.stringify({ sessionId })}\n\n`);

    let fullText = '';
    const onChunk = (text) => {
      fullText += text;
      res.write(`data: ${JSON.stringify({ chunk: text })}\n\n`);
    };
    const onDone = () => {
      sessions.set(sessionId, {
        explanation: fullText,
        chunks: chunkText(content, 1500, 200),
        createdAt: Date.now(),
      });
      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
      setTimeout(() => sessions.delete(sessionId), 2 * 60 * 60 * 1000);
    };

    // Try Gemini → Groq → OpenRouter, skipping on quota/unavailability
    if (geminiKey) {
      try {
        await streamGemini({ apiKey: geminiKey, prompt, onChunk, onDone });
        return;
      } catch (err) {
        const msg = err.message || '';
        if (!isQuotaError(msg)) throw err;
        console.log('[explain] Gemini quota hit, trying Groq...');
      }
    }

    if (groqKey) {
      try {
        await streamGroq({ apiKey: groqKey, messages: [{ role: 'user', content: prompt }], onChunk, onDone });
        return;
      } catch (err) {
        const msg = err.message || '';
        if (!isQuotaError(msg)) throw err;
        console.log('[explain] Groq quota hit, trying OpenRouter...');
      }
    }

    if (orKey) {
      await streamOpenRouter({ apiKey: orKey, messages: [{ role: 'user', content: prompt }], onChunk, onDone });
      return;
    }

    throw new Error('All providers hit quota. Wait a few minutes and try again.');

  } catch (err) {
    res.write(`data: ${JSON.stringify({ error: err.message })}\n\n`);
    res.end();
  }
});

module.exports = router;
module.exports.sessions = sessions;
