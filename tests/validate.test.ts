import { describe, it, expect } from "vitest";
import { isValidSolanaAddress, base58Decode, shortenAddress } from "@/lib/validate";

describe("1. wallet address validation", () => {
  it("accepts real Solana public keys", () => {
    expect(isValidSolanaAddress("4EjLEerv4zEuKbZ4DXoCN7bnxWhqLNvUVoz89DX5FfP5")).toBe(true);
    expect(isValidSolanaAddress("5KXDF6QnqhBj72hDtJNkkpFaQVUfbFXNybMsp3DiK6tD")).toBe(true);
    expect(isValidSolanaAddress("11111111111111111111111111111111")).toBe(true); // system program, 32 bytes
  });
  it("rejects seeds, emails, hex, and wrong lengths", () => {
    expect(isValidSolanaAddress("")).toBe(false);
    expect(isValidSolanaAddress("word " .repeat(12).trim())).toBe(false);
    expect(isValidSolanaAddress("0x9642b23ed1e01df1092b92641051881a322f5d4e")).toBe(false);
    expect(isValidSolanaAddress("short")).toBe(false);
    expect(isValidSolanaAddress(null)).toBe(false);
    expect(isValidSolanaAddress(42)).toBe(false);
  });
  it("rejects strings with base58-invalid characters (0, O, I, l)", () => {
    expect(isValidSolanaAddress("0EjLEerv4zEuKbZ4DXoCN7bnxWhqLNvUVoz89DX5FfP5")).toBe(false);
    expect(isValidSolanaAddress("IEjLEerv4zEuKbZ4DXoCN7bnxWhqLNvUVoz89DX5FfP5")).toBe(false);
  });
  it("decodes to exactly 32 bytes", () => {
    expect(base58Decode("11111111111111111111111111111111")?.length).toBe(32);
    expect(base58Decode("")).toBeNull();
  });
  it("shortens for privacy display", () => {
    expect(shortenAddress("4EjLEerv4zEuKbZ4DXoCN7bnxWhqLNvUVoz89DX5FfP5")).toBe("4EjLEe…X5FfP5");
  });
});
