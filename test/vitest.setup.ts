import crypto from 'node:crypto';

if (process.env.NODE_ENV === 'test' && !process.env.ENCRYPTION_KEY) {
  // Ephemeral per-process CSPRNG key for unit tests only; never persisted or committed.
  process.env.ENCRYPTION_KEY = crypto.randomBytes(32).toString('hex');
}
