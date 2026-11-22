import express from 'express';
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const PORT = 3000;
const ROOT_DIR = process.cwd();
const DEFAULT_SRC_PATH = path.join(ROOT_DIR, 'c_src', 'scientific_calculator.c');
const BIN_DIR = path.join(ROOT_DIR, '.c_bin');
const DEFAULT_BIN_PATH = path.join(BIN_DIR, 'scientific_calculator');
const WORKSPACE_SRC_PATH = path.join(BIN_DIR, 'workspace_calculator.c');
const WORKSPACE_BIN_PATH = path.join(BIN_DIR, 'workspace_calculator');

function getActiveBinaryPath(): { binPath: string; isCustom: boolean } {
  if (fs.existsSync(WORKSPACE_BIN_PATH)) {
    return { binPath: WORKSPACE_BIN_PATH, isCustom: true };
  }
  return { binPath: DEFAULT_BIN_PATH, isCustom: false };
}

async function ensureDefaultBinary(): Promise<void> {
  fs.mkdirSync(BIN_DIR, { recursive: true });
  const needsCompile =
    !fs.existsSync(DEFAULT_BIN_PATH) ||
    fs.statSync(DEFAULT_SRC_PATH).mtimeMs > fs.statSync(DEFAULT_BIN_PATH).mtimeMs;

  if (needsCompile) {
    await execFileAsync('gcc', [
      '-std=c11',
      '-O2',
      '-Wall',
      '-Wextra',
      DEFAULT_SRC_PATH,
      '-o',
      DEFAULT_BIN_PATH,
      '-lm',
    ]);
  }
}

async function getGccVersion(): Promise<string> {
  try {
    const { stdout } = await execFileAsync('gcc', ['--version'], { timeout: 3000 });
    return stdout.split('\n')[0]?.trim() || 'gcc';
  } catch {
    return 'gcc';
  }
}

function runInteractiveBinary(
  binPath: string,
  stdinPayload: string,
): Promise<{ output: string; exitCode: number; timedOut: boolean }> {
  return new Promise((resolve) => {
    const child = spawn(binPath, ['--interactive'], {
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    let timedOut = false;
    let settled = false;

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, 2500);

    child.stdout.on('data', (chunk: Buffer) => {
      if (stdout.length < 65536) {
        stdout += chunk.toString('utf8');
      }
    });

    child.stderr.on('data', (chunk: Buffer) => {
      if (stderr.length < 16384) {
        stderr += chunk.toString('utf8');
      }
    });

    child.on('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ output: err.message, exitCode: 1, timedOut });
    });

    child.on('close', (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      const combined = stderr ? `${stdout}\n${stderr}` : stdout;
      resolve({ output: combined, exitCode: code ?? 0, timedOut });
    });

    child.stdin.write(stdinPayload);
    child.stdin.end();
  });
}

async function startServer(): Promise<void> {
  await ensureDefaultBinary();

  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/c/source', async (_req, res) => {
    try {
      const defaultSource = fs.readFileSync(DEFAULT_SRC_PATH, 'utf8');
      const customExists = fs.existsSync(WORKSPACE_SRC_PATH);
      const source = customExists
        ? fs.readFileSync(WORKSPACE_SRC_PATH, 'utf8')
        : defaultSource;
      const gccVersion = await getGccVersion();

      res.json({
        filename: 'scientific_calculator.c',
        source,
        defaultSource,
        isCustom: customExists && fs.existsSync(WORKSPACE_BIN_PATH),
        gccVersion,
      });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message });
    }
  });

  app.post('/api/c/compile', async (req, res) => {
    const body = req.body as { source?: unknown; reset?: unknown };

    if (body?.reset === true) {
      try {
        if (fs.existsSync(WORKSPACE_SRC_PATH)) fs.unlinkSync(WORKSPACE_SRC_PATH);
        if (fs.existsSync(WORKSPACE_BIN_PATH)) fs.unlinkSync(WORKSPACE_BIN_PATH);
        await ensureDefaultBinary();
        const defaultSource = fs.readFileSync(DEFAULT_SRC_PATH, 'utf8');
        res.json({
          ok: true,
          exitCode: 0,
          stdout: '',
          stderr: '',
          command: 'gcc -std=c11 -O2 -Wall -Wextra scientific_calculator.c -o scientific_calculator -lm',
          durationMs: 0,
          source: defaultSource,
          isCustom: false,
        });
      } catch (err) {
        res.status(500).json({ ok: false, error: (err as Error).message });
      }
      return;
    }

    if (typeof body?.source !== 'string' || body.source.trim().length === 0) {
      res.status(400).json({ ok: false, error: 'Source code must be a non-empty string.' });
      return;
    }

    if (body.source.length > 150_000) {
      res.status(400).json({ ok: false, error: 'Source code exceeds 150 KB limit.' });
      return;
    }

    fs.mkdirSync(BIN_DIR, { recursive: true });
    fs.writeFileSync(WORKSPACE_SRC_PATH, body.source, 'utf8');

    const started = performance.now();
    const args = [
      '-std=c11',
      '-O2',
      '-Wall',
      '-Wextra',
      WORKSPACE_SRC_PATH,
      '-o',
      WORKSPACE_BIN_PATH,
      '-lm',
    ];

    try {
      const { stdout, stderr } = await execFileAsync('gcc', args, { timeout: 10000 });
      const durationMs = Math.round((performance.now() - started) * 100) / 100;
      res.json({
        ok: true,
        exitCode: 0,
        stdout,
        stderr,
        command: 'gcc -std=c11 -O2 -Wall -Wextra scientific_calculator.c -o scientific_calculator -lm',
        durationMs,
        isCustom: true,
      });
    } catch (err) {
      const durationMs = Math.round((performance.now() - started) * 100) / 100;
      const execErr = err as { code?: number; stdout?: string; stderr?: string; message?: string };
      res.json({
        ok: false,
        exitCode: typeof execErr.code === 'number' ? execErr.code : 1,
        stdout: execErr.stdout ?? '',
        stderr: execErr.stderr ?? execErr.message ?? 'Compilation failed.',
        command: 'gcc -std=c11 -O2 -Wall -Wextra scientific_calculator.c -o scientific_calculator -lm',
        durationMs,
        isCustom: fs.existsSync(WORKSPACE_BIN_PATH),
      });
    }
  });

  app.post('/api/c/eval', async (req, res) => {
    const body = req.body as {
      expression?: unknown;
      angleMode?: unknown;
      lastAns?: unknown;
    };

    if (typeof body?.expression !== 'string' || body.expression.trim().length === 0) {
      res.status(400).json({ ok: false, error: 'Expression must be a non-empty string.' });
      return;
    }

    const expression = body.expression.trim();
    if (expression.length > 512) {
      res.status(400).json({ ok: false, error: 'Expression exceeds 512 character limit.' });
      return;
    }

    const angleMode = body.angleMode === 'RAD' ? 'RAD' : 'DEG';
    const lastAns =
      typeof body.lastAns === 'number' && Number.isFinite(body.lastAns)
        ? body.lastAns
        : 0;

    await ensureDefaultBinary();
    const { binPath, isCustom } = getActiveBinaryPath();
    const started = performance.now();

    try {
      const { stdout } = await execFileAsync(
        binPath,
        [
          '--eval',
          expression,
          angleMode === 'RAD' ? '--rad' : '--deg',
          '--ans',
          String(lastAns),
        ],
        { timeout: 3000, maxBuffer: 64 * 1024 },
      );

      const durationMs = Math.round((performance.now() - started) * 100) / 100;
      const resultText = stdout.trim();
      const numericValue = Number(resultText);

      res.json({
        ok: true,
        result: resultText,
        numericValue: Number.isFinite(numericValue) ? numericValue : null,
        durationMs,
        isCustom,
      });
    } catch (err) {
      const durationMs = Math.round((performance.now() - started) * 100) / 100;
      const execErr = err as { stderr?: string; message?: string };
      const rawErr = (execErr.stderr || execErr.message || 'Evaluation failed').trim();
      const cleanErr = rawErr.replace(/^Error:\s*/i, '');
      res.json({
        ok: false,
        error: cleanErr,
        durationMs,
        isCustom,
      });
    }
  });

  app.post('/api/c/cli', async (req, res) => {
    const body = req.body as { lines?: unknown };
    const lines = Array.isArray(body?.lines)
      ? body.lines.filter((line): line is string => typeof line === 'string').slice(0, 100)
      : [];

    await ensureDefaultBinary();
    const { binPath, isCustom } = getActiveBinaryPath();
    const stdinPayload = lines.length > 0 ? `${lines.join('\n')}\n` : '';
    const started = performance.now();
    const result = await runInteractiveBinary(binPath, stdinPayload);
    const durationMs = Math.round((performance.now() - started) * 100) / 100;

    res.json({
      ok: !result.timedOut,
      output: result.output,
      exitCode: result.exitCode,
      timedOut: result.timedOut,
      durationMs,
      isCustom,
    });
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (isProd) {
    const distDir = path.join(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CalcLab C server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start CalcLab C server:', err);
  process.exit(1);
});
