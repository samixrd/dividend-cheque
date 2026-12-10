const ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const MAP: Record<string, number> = Object.fromEntries([...ALPHABET].map((c, i) => [c, i]));

/** Base58-decode to bytes. Returns null on invalid characters. */
export function base58Decode(input: string): Uint8Array | null {
  if (!input || typeof input !== "string") return null;
  let leadingZeros = 0;
  for (const ch of input) { if (ch === "1") leadingZeros++; else break; }
  const bytes: number[] = new Array(leadingZeros).fill(0);
  for (const ch of input) {
    const val = MAP[ch];
    if (val === undefined) return null;
    let carry = val;
    for (let i = bytes.length - 1; i >= 0; i--) {
      carry += 58 * bytes[i];
      bytes[i] = carry % 256;
      carry = Math.floor(carry / 256);
    }
    while (carry > 0) { bytes.unshift(carry % 256); carry = Math.floor(carry / 256); }
  }
  return Uint8Array.from(bytes);
}

/** A Solana wallet address is base58 encoding of a 32-byte Ed25519 public key. */
export function isValidSolanaAddress(address: unknown): boolean {
  if (typeof address !== "string") return false;
  const trimmed = address.trim();
  if (trimmed.length < 32 || trimmed.length > 44) return false;
  const decoded = base58Decode(trimmed);
  return decoded !== null && decoded.length === 32;
}

export function shortenAddress(address: string): string {
  if (address.length <= 12) return address;
  return `${address.slice(0, 6)}…${address.slice(-6)}`;
}
