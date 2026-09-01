import { spawn } from 'node:child_process';
import { createWriteStream } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const fixtureDir = path.join(root, 'fixtures');
const fixturePath = path.join(fixtureDir, 'sample-receipt.jpg');

/** Tiny valid JPEG (1×1) — enough to exercise multipart + mock vision path. */
const TINY_JPEG = Buffer.from(
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wCEAAkGBxISEhUSEhIVFhUVFRUVFRUVFRUVFRUWFxUVFRUYHSggGBolGxUVITEhJSkrLi4uFx8zODMtNygtLisBCgoKDg0OGxAQGy0lHyUtLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLS0tLf/AABEIAAEAAQMBIgACEQEDEQH/xAAbAAACAwEBAQAAAAAAAAAAAAADBAECBQYAB//EABUBAQEAAAAAAAAAAAAAAAAAAAAB/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEAMQAAAB6E//xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAEFAl//xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oACAEDAQE/AX//xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oACAECAQE/AX//xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAY/Al//xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAE/IX//2gAMAwEAAgADAAAAEPP/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oACAEDAQE/EX//xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oACAECAQE/EX//xAAUEAEAAAAAAAAAAAAAAAAAAAAA/9oACAEBAAE/IX//2Q==',
  'base64',
);

async function ensureFixture(): Promise<string> {
  await mkdir(fixtureDir, { recursive: true });
  await writeFile(fixturePath, TINY_JPEG);
  return fixturePath;
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForHealth(baseUrl: string, attempts = 40): Promise<void> {
  for (let i = 0; i < attempts; i += 1) {
    try {
      const res = await fetch(`${baseUrl}/health`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await wait(250);
  }
  throw new Error('Server did not become healthy in time');
}

async function main(): Promise<void> {
  const port = Number(process.env.PORT ?? 8787);
  const baseUrl = `http://127.0.0.1:${port}`;
  const imagePath = await ensureFixture();

  const child = spawn('npx', ['tsx', 'src/index.ts'], {
    cwd: root,
    env: {
      ...process.env,
      VISION_PROVIDER: process.env.VISION_PROVIDER ?? 'mock',
      PORT: String(port),
      HOST: '127.0.0.1',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  const logPath = path.join(root, 'tmp-smoke.log');
  await mkdir(path.dirname(logPath), { recursive: true }).catch(() => undefined);
  const log = createWriteStream(logPath);
  child.stdout.pipe(log);
  child.stderr.pipe(log);

  try {
    await waitForHealth(baseUrl);

    const form = new FormData();
    const bytes = await import('node:fs/promises').then((fs) => fs.readFile(imagePath));
    form.append('image', new Blob([bytes], { type: 'image/jpeg' }), 'sample-receipt.jpg');

    const res = await fetch(`${baseUrl}/v1/parse-receipt`, {
      method: 'POST',
      body: form,
      headers: { Accept: 'application/json' },
    });

    const text = await res.text();
    if (!res.ok) {
      throw new Error(`Smoke parse failed: HTTP ${res.status} ${text}`);
    }

    const json = JSON.parse(text) as {
      merchant: string | null;
      items: unknown[];
    };

    if (!Array.isArray(json.items) || json.items.length === 0) {
      throw new Error('Smoke parse returned empty items');
    }

    console.log('SMOKE OK');
    console.log(JSON.stringify(json, null, 2));
  } finally {
    child.kill('SIGTERM');
  }
}

main().catch((error) => {
  console.error('SMOKE FAILED', error);
  process.exit(1);
});
