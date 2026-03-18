import express from 'express';
import path from 'path';

const app = express();
const PORT = process.env.PORT || 3300;
const PUBLIC_DIR = path.join(__dirname, 'public');

app.use(express.static(PUBLIC_DIR));

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', uptime: process.uptime() });
});

app.listen(PORT, () => {
  console.log(`Command Centre running on http://localhost:${PORT}`);
});
