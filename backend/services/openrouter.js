const fetch = require('node-fetch');

// Free models on OpenRouter (suffix :free = always free tier)
const OPENROUTER_MODELS = [
  'google/gemini-2.0-flash-exp:free',
  'meta-llama/llama-3.3-70b-instruct:free',
  'deepseek/deepseek-r1-0528:free',
  'qwen/qwen3-235b-a22b:free',
  'microsoft/phi-4-reasoning-plus:free',
  'meta-llama/llama-3.1-8b-instruct:free',
];

async function streamOpenRouter({ apiKey, messages, onChunk, onDone }) {
  let lastErr;

  for (const model of OPENROUTER_MODELS) {
    try {
      console.log(`[openrouter] trying model: ${model}`);
      await _streamWithModel({ apiKey, model, messages, onChunk, onDone });
      return;
    } catch (err) {
      const msg = err.message || String(err);
      lastErr = msg;
      const isFallback = msg.includes('429') || msg.includes('quota') || msg.includes('rate')
        || msg.includes('404') || msg.includes('not found') || msg.includes('decommissioned')
        || msg.includes('unavailable') || msg.includes('overloaded');

      if (isFallback && model !== OPENROUTER_MODELS[OPENROUTER_MODELS.length - 1]) {
        console.log(`[openrouter] ${model} unavailable, trying next...`);
        continue;
      }
      throw new Error(msg);
    }
  }

  throw new Error(`No working OpenRouter model found. Last error: ${lastErr}`);
}

async function _streamWithModel({ apiKey, model, messages, onChunk, onDone }) {
  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': 'http://localhost:5173',
      'X-Title': 'Research Explainer',
    },
    body: JSON.stringify({ model, messages, stream: true }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`${response.status} ${text}`);
  }

  const reader = response.body;
  const decoder = new TextDecoder();
  let buffer = '';

  for await (const raw of reader) {
    buffer += decoder.decode(raw, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop();

    for (const line of lines) {
      if (!line.startsWith('data: ')) continue;
      const data = line.slice(6).trim();
      if (data === '[DONE]') { onDone(); return; }
      try {
        const payload = JSON.parse(data);
        const text = payload.choices?.[0]?.delta?.content || '';
        if (text) onChunk(text);
      } catch { /* skip */ }
    }
  }

  onDone();
}

module.exports = { streamOpenRouter };
