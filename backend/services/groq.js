const Groq = require('groq-sdk');

// Live free models from Groq API (verified 2025)
const GROQ_MODELS = [
  'llama-3.3-70b-versatile',
  'meta-llama/llama-4-scout-17b-16e-instruct',
  'moonshotai/kimi-k2-instruct',
  'qwen/qwen3-32b',
  'llama-3.1-8b-instant',
];

async function streamGroq({ apiKey, messages, onChunk, onDone }) {
  const groq = new Groq({ apiKey });

  for (let i = 0; i < GROQ_MODELS.length; i++) {
    const model = GROQ_MODELS[i];
    try {
      console.log(`[groq] trying model: ${model}`);
      await _streamWithModel({ groq, model, messages, onChunk, onDone });
      return; // success
    } catch (err) {
      const msg = err.message || String(err);
      const isQuota = msg.includes('429') || msg.includes('Too Many Requests') || msg.includes('quota') || msg.includes('rate_limit');
      const isNotFound = msg.includes('404') || msg.includes('not found') || msg.includes('does not exist') || msg.includes('decommissioned') || msg.includes('deprecated');

      if ((isQuota || isNotFound) && i < GROQ_MODELS.length - 1) {
        console.log(`[groq] model ${model} unavailable (${isQuota ? 'quota' : 'not found'}), trying next...`);
        continue;
      }
      throw new Error(msg);
    }
  }
}

async function _streamWithModel({ groq, model, messages, onChunk, onDone }) {
  const stream = await groq.chat.completions.create({
    model,
    messages,
    temperature: 0.4,
    max_tokens: 4096,
    stream: true,
  });

  for await (const chunk of stream) {
    const text = chunk.choices[0]?.delta?.content || '';
    if (text) onChunk(text);
  }

  onDone();
}

module.exports = { streamGroq };
