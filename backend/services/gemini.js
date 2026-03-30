const { GoogleGenerativeAI } = require('@google/generative-ai');

// Tried in order only if previous returns 404 (model not found)
const GEMINI_MODELS = ['gemini-2.0-flash', 'gemini-2.0-flash-lite', 'gemini-1.5-flash'];

async function streamGemini({ apiKey, prompt, systemInstruction, onChunk, onDone }) {
  const genAI = new GoogleGenerativeAI(apiKey);

  let lastErr;
  for (const modelName of GEMINI_MODELS) {
    try {
      console.log(`[gemini] using model: ${modelName}`);
      await _streamWithModel({ genAI, modelName, prompt, systemInstruction, onChunk, onDone });
      return;
    } catch (err) {
      const msg = err.message || String(err);
      lastErr = msg;

      if (msg.includes('404') || msg.includes('not found')) {
        // Model doesn't exist on this key/region — try next
        console.log(`[gemini] ${modelName} not found, trying next model...`);
        continue;
      }

      // 429 quota, auth error, or anything else — fail immediately with clear message
      if (msg.includes('429') || msg.includes('quota') || msg.includes('Too Many Requests')) {
        throw new Error('Gemini quota exceeded. Wait a minute and try again, or create a new API key at aistudio.google.com.');
      }
      throw new Error(msg);
    }
  }

  throw new Error(`No working Gemini model found. Last error: ${lastErr}`);
}

async function _streamWithModel({ genAI, modelName, prompt, systemInstruction, onChunk, onDone }) {
  const modelConfig = {
    generationConfig: { temperature: 0.3, maxOutputTokens: 8192, topP: 0.95 },
  };
  if (systemInstruction) modelConfig.systemInstruction = systemInstruction;

  const model = genAI.getGenerativeModel({ model: modelName, ...modelConfig });
  const result = await model.generateContentStream(prompt);

  for await (const chunk of result.stream) {
    const text = chunk.text();
    if (text) onChunk(text);
  }

  onDone();
}

module.exports = { streamGemini };
