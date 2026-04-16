export async function generateHash(data: string): Promise<string> {
  const encoder = new TextEncoder();
  const dataBuffer = encoder.encode(data);
  const hashBuffer = await crypto.subtle.digest('SHA-256', dataBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

export function generateBatchId(): string {
  const prefix = 'AYR';
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${prefix}-${timestamp}-${random}`;
}

// Deterministic batch ID derived from harvest inputs.
// Used to make duplicate submissions detectable.
export async function generateDeterministicBatchId(seed: string): Promise<string> {
  const hash = await generateHash(seed);
  // Keep a human-friendly prefix while still embedding a 256-bit hash.
  return `AYR-${hash}`;
}
