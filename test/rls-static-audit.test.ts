import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';

describe('Static SQL Migration RLS Audit', () => {
  it('ensures every CREATE TABLE in db/migrations/*.sql has ENABLE ROW LEVEL SECURITY', () => {
    const migDir = path.resolve(process.cwd(), 'db/migrations');
    const files = fs
      .readdirSync(migDir)
      .filter((f) => f.endsWith('.sql'))
      .sort();

    const allSql = files
      .map((f) => fs.readFileSync(path.join(migDir, f), 'utf8'))
      .join('\n');

    const createdTables = new Set<string>();
    const createRegex = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(?:public\.)?([a-zA-Z0-9_]+)/gi;
    let match: RegExpExecArray | null;
    while ((match = createRegex.exec(allSql)) !== null) {
      createdTables.add(match[1].toLowerCase());
    }

    const rlsEnabledTables = new Set<string>();
    const rlsRegex = /ALTER\s+TABLE\s+(?:public\.)?([a-zA-Z0-9_]+)\s+ENABLE\s+ROW\s+LEVEL\s+SECURITY/gi;
    while ((match = rlsRegex.exec(allSql)) !== null) {
      rlsEnabledTables.add(match[1].toLowerCase());
    }

    const missingRls = Array.from(createdTables).filter((t) => !rlsEnabledTables.has(t));
    expect(createdTables.size).toBeGreaterThan(10);
    expect(missingRls, `Tables missing ENABLE ROW LEVEL SECURITY: ${missingRls.join(', ')}`).toEqual([]);
  });
});
