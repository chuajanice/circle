import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

// Passwords are stored as salted scrypt hashes (built into Node.js, no extra package)
const derive = (pw: string, salt: Buffer) => new Promise<Buffer>((ok, fail) => scrypt(pw, salt, 64, (e, key) => (e ? fail(e) : ok(key))));

export async function hashPassword(pw: string) {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("hex")}$${(await derive(pw, salt)).toString("hex")}`;
}

export async function verifyPassword(pw: string, stored: string) {
  const [, salt, hash] = stored.split("$");
  if (!salt || !hash) return false;
  const want = Buffer.from(hash, "hex");
  const got = await derive(pw, Buffer.from(salt, "hex"));
  return got.length === want.length && timingSafeEqual(got, want);
}
