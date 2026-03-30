/**
 * Split text into overlapping chunks.
 * @param {string} text
 * @param {number} chunkSize - target max chars per chunk
 * @param {number} overlap   - chars of previous chunk to prepend to next chunk
 * @returns {string[]}
 */
function chunkText(text, chunkSize = 1500, overlap = 200) {
  const paragraphs = text.split(/\n\n+/);
  const chunks = [];
  let current = '';

  for (const paragraph of paragraphs) {
    const candidate = current ? current + '\n\n' + paragraph : paragraph;

    if (candidate.length > chunkSize && current.length > 0) {
      chunks.push(current);
      // Prepend overlap from end of previous chunk
      const overlapText = current.slice(-overlap);
      current = overlapText + '\n\n' + paragraph;
    } else {
      current = candidate;
    }
  }

  if (current.trim()) {
    chunks.push(current);
  }

  return chunks;
}

const STOPWORDS = new Set([
  'the', 'a', 'an', 'is', 'it', 'in', 'on', 'at', 'to',
  'for', 'of', 'and', 'or', 'but', 'with', 'as', 'by',
]);

/**
 * Find the most relevant chunks for a query using TF scoring.
 * @param {string[]} chunks
 * @param {string} query
 * @param {number} topK
 * @returns {string[]}
 */
function findRelevantChunks(chunks, query, topK = 5) {
  const queryTokens = query
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w && !STOPWORDS.has(w));

  if (queryTokens.length === 0) {
    return chunks.slice(0, topK);
  }

  const scored = chunks.map((chunk) => {
    const chunkWords = chunk.toLowerCase().split(/\s+/).filter(Boolean);
    const chunkWordCount = chunkWords.length || 1;

    let tfScore = 0;
    for (const token of queryTokens) {
      const count = chunkWords.filter((w) => w.includes(token)).length;
      tfScore += count / chunkWordCount;
    }

    return { chunk, score: tfScore };
  });

  scored.sort((a, b) => b.score - a.score);

  return scored.slice(0, topK).map((s) => s.chunk);
}

module.exports = { chunkText, findRelevantChunks };
