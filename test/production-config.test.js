import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function runProductionStartup(overrides) {
  const dataDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'chants-messe-config-test-'));
  const env = {
    ...process.env,
    NODE_ENV: 'production',
    DATA_DIR: dataDirectory,
    SESSION_SECRET: '0123456789abcdef'.repeat(4),
    ADMIN_PASSWORD: 'secure-test-password-2026',
    PUBLIC_URL: 'https://chants.example.org',
    ...overrides
  };
  const result = spawnSync(process.execPath, ['server.js'], {
    cwd: projectRoot,
    env,
    encoding: 'utf8',
    timeout: 10_000
  });
  return { ...result, dataDirectory };
}

test('la production refuse de démarrer sans secret de session robuste', () => {
  const result = runProductionStartup({ SESSION_SECRET: '' });
  try {
    assert.equal(result.status, 1);
    assert.match(result.stderr, /SESSION_SECRET/);
    assert.equal(fs.existsSync(path.join(result.dataDirectory, 'application.sqlite')), false);
  } finally {
    fs.rmSync(result.dataDirectory, { recursive: true, force: true });
  }
});

test('la production refuse les URL de démonstration ou non HTTPS', () => {
  for (const publicUrl of ['http://chants.example.org', 'https://your-domain.example']) {
    const result = runProductionStartup({ PUBLIC_URL: publicUrl });
    try {
      assert.equal(result.status, 1);
      assert.match(result.stderr, /PUBLIC_URL/);
    } finally {
      fs.rmSync(result.dataDirectory, { recursive: true, force: true });
    }
  }
});
