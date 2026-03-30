const express = require('express');
const multer = require('multer');
const pdfParse = require('pdf-parse');

const router = express.Router();

const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    cb(null, true);
  },
});

router.post('/', upload.single('pdf'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No PDF file uploaded' });
  }

  try {
    const result = await pdfParse(req.file.buffer);

    let text = result.text;

    // Replace multiple spaces/tabs with single space
    text = text.replace(/[ \t]+/g, ' ');

    // Replace 3+ newlines with double newline
    text = text.replace(/\n{3,}/g, '\n\n');

    // Normalize unicode
    text = text.normalize('NFKC');

    // Fix hyphenated line breaks
    text = text.replace(/(\w)-\n(\w)/g, '$1$2');

    if (!text || text.trim().length < 50) {
      return res.status(422).json({
        error: 'This appears to be a scanned PDF. Text extraction failed. Try copy-pasting the content as a topic instead.',
      });
    }

    // Detect sections
    const lines = text.split('\n');
    const sectionPattern = /^(\d+\.?\s+[A-Z]|[A-Z]{3,}|#{1,3}\s)/;
    const detectedSections = [];
    const seen = new Set();

    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed && sectionPattern.test(trimmed) && !seen.has(trimmed)) {
        seen.add(trimmed);
        detectedSections.push(trimmed);
        if (detectedSections.length >= 20) break;
      }
    }

    const wordCount = text.split(/\s+/).filter(Boolean).length;

    return res.json({
      text,
      pageCount: result.numpages,
      wordCount,
      detectedSections,
    });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

module.exports = router;
