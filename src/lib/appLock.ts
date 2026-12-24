/**
 * App lock: a PIN that covers the screen on this device. Only a salted hash is kept, in this browser.
 * It keeps passers-by out of an open app; the account password and the database rules are the real protection.
 */
interface Stored {
  salt: string;
  hash: string;
}
const KEY = (member: string) => `nx.lock.${member}`;
const hex = (b: ArrayBuffer | Uint8Array) =>
  [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");

export async function hashPin(pin: string, salt: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", enc.encode(pin), "PBKDF2", false, [
    "deriveBits",
  ]);
  return hex(
    await crypto.subtle.deriveBits(
      { name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt), iterations: 200_000 },
      key,
      256,
    ),
  );
}
export const validPin = (pin: string) => /^\d{4,6}$/.test(pin);
export const hasPin = (member: string) => window.localStorage.getItem(KEY(member)) !== null;
export async function setPin(member: string, pin: string) {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  const v: Stored = { salt, hash: await hashPin(pin, salt) };
  window.localStorage.setItem(KEY(member), JSON.stringify(v));
  window.dispatchEvent(new Event("nx-lock"));
}
export function clearPin(member: string) {
  window.localStorage.removeItem(KEY(member));
  window.dispatchEvent(new Event("nx-lock"));
}
export async function checkPin(member: string, pin: string): Promise<boolean> {
  const raw = window.localStorage.getItem(KEY(member));
  if (!raw) return true;
  try {
    const v = JSON.parse(raw) as Stored;
    return (await hashPin(pin, v.salt)) === v.hash;
  } catch {
    return false;
  }
}
