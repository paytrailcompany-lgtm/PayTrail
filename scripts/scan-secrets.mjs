#!/usr/bin/env node
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const COMPROMISED_ENCRYPTION_KEY_SHA256 =
  '8dd7bbbb5c80ad06ebae249816c78fa6be96776004f4ad9337441df11c2c645b';

const ALLOWED_TEST_FIXTURE_PATHS = new Set([
  'lib/logger.test.ts',
  'lib/validations/waba.test.ts',
  'lib/security/ratelimit.test.ts',
  'lib/env.test.ts',
  'test/owner-singleton.test.ts',
]);

const SKIP_BINARY_EXT_RE = /\.(png|jpg|jpeg|webp|gif|ico|svg|woff2?|pdf|lock)$/i;

const SECRET_RULES = [
  { name: 'Supabase Secret Key (sb_secret_)', re: /sb_secret_[A-Za-z0-9_\-]{12,}/g },
  { name: 'Supabase JWT Token (eyJ...)', re: /eyJhbGciOi[A-Za-z0-9_\-\.]{20,}/g },
  { name: 'Resend API Key (re_)', re: /\bre_[A-Za-z0-9_]{16,}/g },
  { name: 'Razorpay Live/Test Key Secret or Live Key', re: /rzp_live_[A-Za-z0-9]{10,}/g },
  { name: 'Google API / Gemini Key (AIza)', re: /AIza[0-9A-Za-z\-_]{20,}/g },
  { name: 'Meta Access Token (EAA)', re: /\bEAA[A-Za-z0-9]{20,}/g },
  { name: 'Sentry Auth Token (sntrys_)', re: /sntrys_[A-Za-z0-9_\-]{15,}/g },
  { name: 'Hex 64-char Encryption Key literal', re: /(?:ENCRYPTION_KEY|FALLBACK_KEY)\s*[:=]\s*['"]?([0-9a-fA-F]{64})['"]?/g },
  { name: 'Postgres Connection String with Credentials', re: /postgres(?:ql)?:\/\/[^:\s'"`]+:[^@\s'"`]+@[^\s'"`]+/g },
  { name: 'Private Key PEM Block', re: /-----BEGIN (?:RSA |EC |OPENSSH |PRIVATE )?KEY-----/g },
];

function isPlaceholder(matchStr) {
  const lower = matchStr.toLowerCase();
  return (
    lower.includes('placeholder') ||
    lower.includes('your_') ||
    lower.includes('your-') ||
    lower.includes('mock_') ||
    lower.includes('mock-') ||
    lower.includes('example') ||
    lower.includes('00000000')
  );
}

function maskMatch(value) {
  return `${value.slice(0, 4)}***(${value.length} chars)`;
}

function getFiles(stagedOnly) {
  if (stagedOnly) {
    const out = execFileSync('git', ['diff', '--cached', '--name-only', '--diff-filter=ACMR'], {
      encoding: 'utf8',
    });
    return out
      .split(/\r?\n/)
      .map((s) => s.trim().replace(/\\/g, '/'))
      .filter(Boolean);
  }
  const tracked = execFileSync('git', ['ls-files'], { encoding: 'utf8' });
  const untracked = execFileSync('git', ['ls-files', '--others', '--exclude-standard'], {
    encoding: 'utf8',
  });
  return Array.from(
    new Set(
      `${tracked}\n${untracked}`
        .split(/\r?\n/)
        .map((s) => s.trim().replace(/\\/g, '/'))
        .filter(Boolean)
    )
  );
}

const stagedOnly = process.argv.includes('--staged');
const files = getFiles(stagedOnly);
const findings = [];

for (const file of files) {
  const base = path.basename(file);
  if ((base === '.env' || base.startsWith('.env.')) && base !== '.env.example') {
    findings.push({
      file,
      line: 1,
      type: 'Forbidden Environment File Tracked/Staged',
      masked: base,
    });
    continue;
  }

  if (SKIP_BINARY_EXT_RE.test(file) || !fs.existsSync(file)) continue;
  const stat = fs.statSync(file);
  if (!stat.isFile() || stat.size > 2 * 1024 * 1024) continue;

  const content = fs.readFileSync(file, 'utf8');
  const lines = content.split(/\r?\n/);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Check any 64-hex token against revoked legacy key fingerprint
    const hex64Matches = line.match(/\b[0-9a-fA-F]{64}\b/g);
    if (hex64Matches) {
      for (const hex of hex64Matches) {
        const digest = crypto.createHash('sha256').update(Buffer.from(hex, 'hex')).digest('hex');
        if (digest === COMPROMISED_ENCRYPTION_KEY_SHA256) {
          findings.push({
            file,
            line: i + 1,
            type: 'Revoked Legacy ENCRYPTION_KEY Literal Detected',
            masked: maskMatch(hex),
          });
        }
      }
    }

    if (ALLOWED_TEST_FIXTURE_PATHS.has(file)) continue;

    for (const rule of SECRET_RULES) {
      rule.re.lastIndex = 0;
      let match;
      while ((match = rule.re.exec(line)) !== null) {
        const token = match[1] || match[0];
        if (isPlaceholder(match[0])) continue;
        findings.push({
          file,
          line: i + 1,
          type: rule.name,
          masked: maskMatch(token),
        });
      }
    }
  }
}

if (findings.length > 0) {
  console.error(`\n[SECRET SCAN FAILED] Found ${findings.length} potential secret exposure(s):`);
  for (const f of findings) {
    console.error(`  - ${f.file}:${f.line} [${f.type}] ${f.masked}`);
  }
  console.error('\nRemove or rotate any leaked secrets before committing.\n');
  process.exit(1);
}

console.log(
  `[SECRET SCAN PASSED] Scanned ${files.length} ${stagedOnly ? 'staged' : 'tracked'} file(s) with 0 secret leaks.`
);
