import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';

const PORT = Number(process.env.PORT) || 3000;
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

async function startServer(): Promise<void> {
  const app = express();

  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/uploads', (req, res) => {
    try {
      const { dataUrl } = req.body as { dataUrl?: unknown };
      if (typeof dataUrl !== 'string') {
        res.status(400).json({ error: 'Missing image data payload.' });
        return;
      }

      const match = dataUrl.match(
        /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/
      );
      if (!match) {
        res.status(400).json({
          error: 'Unsupported image format. Please upload a JPEG, PNG, or WebP photo.',
        });
        return;
      }

      const mimeType = match[1];
      const base64Body = match[2];
      const buffer = Buffer.from(base64Body, 'base64');

      if (buffer.length === 0 || buffer.length > MAX_IMAGE_BYTES) {
        res.status(413).json({
          error: 'Photo exceeds the 2 MB size limit after compression.',
        });
        return;
      }

      const ext =
        mimeType === 'image/png'
          ? 'png'
          : mimeType === 'image/webp'
          ? 'webp'
          : 'jpg';
      const rand = Math.random().toString(36).slice(2, 8);
      const filename = `incident_${Date.now()}_${rand}.${ext}`;
      const targetPath = path.join(UPLOADS_DIR, filename);

      fs.writeFileSync(targetPath, buffer);

      res.status(201).json({
        photoUrl: `/uploads/${filename}`,
        sizeBytes: buffer.length,
      });
    } catch (err) {
      console.error('Upload error:', err);
      res.status(500).json({ error: 'Failed to store uploaded photo.' });
    }
  });

  const DATA_DIR = path.resolve(process.cwd(), 'data');
  const INQUIRIES_FILE = path.join(DATA_DIR, 'inquiries.json');

  app.post('/api/inquiries', (req, res) => {
    try {
      const body = req.body as {
        organization?: unknown;
        email?: unknown;
        city?: unknown;
        stretch?: unknown;
        focus?: unknown;
        message?: unknown;
      };
      const organization =
        typeof body.organization === 'string' ? body.organization.trim() : '';
      const email = typeof body.email === 'string' ? body.email.trim() : '';
      const city = typeof body.city === 'string' ? body.city.trim() : '';
      const stretch =
        typeof body.stretch === 'string' ? body.stretch.trim() : '';
      const focus = typeof body.focus === 'string' ? body.focus.trim() : '';
      const message =
        typeof body.message === 'string' ? body.message.trim() : '';

      if (organization.length < 2 || organization.length > 100) {
        res.status(400).json({ error: 'Please enter a valid chapter or organization name (2–100 chars).' });
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      if (city.length < 2 || city.length > 80) {
        res.status(400).json({ error: 'Please enter your city or ghat town.' });
        return;
      }
      if (
        !['Upper Basin', 'Central MP', 'Nimar & Malwa', 'Lower Estuary'].includes(
          stretch
        )
      ) {
        res.status(400).json({ error: 'Please select a valid Narmada river stretch.' });
        return;
      }
      if (message.length < 10 || message.length > 600) {
        res.status(400).json({ error: 'Please include brief coordination details (10–600 chars).' });
        return;
      }

      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      const existing: unknown[] = fs.existsSync(INQUIRIES_FILE)
        ? (JSON.parse(fs.readFileSync(INQUIRIES_FILE, 'utf8')) as unknown[])
        : [];
      const inquiryId = `nw_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const entry = {
        id: inquiryId,
        organization,
        email,
        city,
        stretch,
        focus: focus || 'Ghat Cleanup Drives',
        message,
        createdAt: new Date().toISOString(),
      };
      existing.push(entry);
      fs.writeFileSync(INQUIRIES_FILE, JSON.stringify(existing.slice(-200), null, 2));

      res.status(201).json({ ok: true, id: inquiryId });
    } catch (err) {
      console.error('Inquiry save error:', err);
      res.status(500).json({ error: 'Unable to save inquiry right now.' });
    }
  });

  app.use(
    '/uploads',
    express.static(UPLOADS_DIR, {
      maxAge: '7d',
      fallthrough: false,
    })
  );

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Narmada Watch server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
