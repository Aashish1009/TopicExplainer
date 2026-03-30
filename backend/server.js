require('dotenv').config();

const express = require('express');
const cors = require('cors');

const parsePdfRouter = require('./routes/parse-pdf');
const explainRouter = require('./routes/explain');
const chatRouter = require('./routes/chat');

const app = express();

app.use(cors({
  origin: process.env.ALLOWED_ORIGIN
    ? [process.env.ALLOWED_ORIGIN, 'http://localhost:5173']
    : 'http://localhost:5173',
}));

app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.get('/api/keys-status', (req, res) => {
  res.json({
    gemini: !!process.env.GEMINI_API_KEY,
    groq: !!process.env.GROQ_API_KEY,
  });
});

app.use('/api/parse-pdf', parsePdfRouter);
app.use('/api/explain', explainRouter);
app.use('/api/chat', chatRouter);

// Global error handler
app.use((err, req, res, next) => {
  res.status(500).json({ error: err.message });
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
