import express, { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';

const app = express();
const PORT = process.env.PORT || 3200;
const REPORTS_DIR = path.join(process.cwd(), 'reports');
const PUBLIC_DIR = path.join(__dirname, 'public');

// Ensure reports directory exists
if (!fs.existsSync(REPORTS_DIR)) {
  fs.mkdirSync(REPORTS_DIR, { recursive: true });
}

// Serve static files
app.use(express.static(PUBLIC_DIR));

// Health check endpoint
app.get('/health', (req: Request, res: Response) => {
  res.json({ status: 'ok', uptime: process.uptime() });
});

// Get all reports
app.get('/api/reports', (req: Request, res: Response) => {
  try {
    // Ensure reports directory exists
    if (!fs.existsSync(REPORTS_DIR)) {
      fs.mkdirSync(REPORTS_DIR, { recursive: true });
    }

    const files = fs.readdirSync(REPORTS_DIR).filter(file => file.endsWith('.json'));
    const reports = files
      .sort()
      .reverse() // Newest first
      .map(filename => {
        try {
          const content = JSON.parse(fs.readFileSync(path.join(REPORTS_DIR, filename), 'utf8'));
          const report = content.report || content;
          return {
            filename,
            reportType: content.reportType || 'unknown',
            generatedAt: report.generatedAt || null,
            summary: {
              newItems: report.newItemsThisRun || 0,
              totalInKb: report.totalItemsInKb || 0,
              highConviction: (report.highConvictionItems || []).length,
              topItems: (report.topItems || []).length,
              flagged: (report.flaggedForOps || []).length,
            }
          };
        } catch {
          return {
            filename,
            reportType: 'error',
            generatedAt: null,
            summary: { newItems: 0, totalInKb: 0, highConviction: 0, topItems: 0, flagged: 0 }
          };
        }
      });
    res.json(reports);
  } catch (error) {
    console.error('Error reading reports:', error);
    res.status(500).json({ error: 'Failed to read reports' });
  }
});

// Get latest report (must come before :filename route)
app.get('/api/reports/latest', (req: Request, res: Response) => {
  try {
    // Ensure reports directory exists
    if (!fs.existsSync(REPORTS_DIR)) {
      fs.mkdirSync(REPORTS_DIR, { recursive: true });
    }

    const files = fs.readdirSync(REPORTS_DIR)
      .filter(file => file.endsWith('.json'))
      .sort()
      .reverse();

    if (files.length === 0) {
      res.status(404).json({ error: 'No reports found' });
      return;
    }

    const latestFile = files[0];
    const content = fs.readFileSync(path.join(REPORTS_DIR, latestFile), 'utf8');
    res.json(JSON.parse(content));
  } catch (error) {
    console.error('Error reading latest report:', error);
    res.status(500).json({ error: 'Failed to read latest report' });
  }
});

// Get specific report
app.get('/api/reports/:filename', (req: Request, res: Response) => {
  try {
    const filename = req.params.filename;
    // Security: prevent directory traversal
    if (filename.includes('..') || filename.includes('/')) {
      res.status(400).json({ error: 'Invalid filename' });
      return;
    }

    const filepath = path.join(REPORTS_DIR, filename);
    if (!fs.existsSync(filepath)) {
      res.status(404).json({ error: 'Report not found' });
      return;
    }

    const content = fs.readFileSync(filepath, 'utf8');
    res.json(JSON.parse(content));
  } catch (error) {
    console.error('Error reading report:', error);
    res.status(500).json({ error: 'Failed to read report' });
  }
});

// SSE endpoint for events
const sseClients: Response[] = [];

app.get('/api/events', (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  // Send initial comment to keep connection alive
  res.write(': connected\n\n');

  sseClients.push(res);

  req.on('close', () => {
    const index = sseClients.indexOf(res);
    if (index > -1) {
      sseClients.splice(index, 1);
    }
  });
});

// Watch for new files in reports directory
let watcher: fs.FSWatcher | null = null;

function startWatcher() {
  try {
    watcher = fs.watch(REPORTS_DIR, (eventType, filename) => {
      if (filename && filename.endsWith('.json')) {
        // Send named SSE event so client's addEventListener('new_report') fires
        const event = { type: 'new_report', filename };
        sseClients.forEach(client => {
          client.write(`event: new_report\ndata: ${JSON.stringify(event)}\n\n`);
        });
      }
    });
  } catch (error) {
    console.error('Error starting file watcher:', error);
  }
}

startWatcher();

// Start server
app.listen(PORT, () => {
  console.log(`Dashboard server running on http://localhost:${PORT}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  if (watcher) {
    watcher.close();
  }
  process.exit(0);
});
