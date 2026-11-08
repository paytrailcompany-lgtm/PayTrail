/**
 * Constant-Time String Comparison Utility
 *
 * Prevents timing attacks when comparing sensitive secrets, API tokens,
 * and authentication hashes. Operates without early exit on mismatch.
 */

export function constantTimeCompare(a: string | null | undefined, b: string | null | undefined): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') {
    return false;
  }

  const aLen = a.length;
  const bLen = b.length;

  // Track length mismatch without early exit
  let mismatch = aLen === bLen ? 0 : 1;

  // Process maximum length to normalize iteration count
  const len = Math.max(aLen, bLen);

  for (let i = 0; i < len; i++) {
    const charA = i < aLen ? a.charCodeAt(i) : 0;
    const charB = i < bLen ? b.charCodeAt(i) : 0;
    mismatch |= charA ^ charB;
  }

  return mismatch === 0;
}
