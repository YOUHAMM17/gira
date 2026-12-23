const hexa = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b as ArrayBuffer)].map((x) => x.toString(16).padStart(2, '0')).join('');
const octets = (h: string) => Uint8Array.from(h.match(/../g) ?? [], (x) => parseInt(x, 16));
export const jeton = (n = 32) => hexa(crypto.getRandomValues(new Uint8Array(n)));
export const empreinte = async (s: string) => hexa(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));

const TOURS = 100_000; // maximum accepté par Workers
export async function hacher(mdp: string, sel = jeton(16)): Promise<{ sel: string; hache: string }> {
  const cle = await crypto.subtle.importKey('raw', new TextEncoder().encode(mdp.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
  return { sel, hache: hexa(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: octets(sel), iterations: TOURS }, cle, 256)) };
}
export function pareils(a: string, b: string): boolean {
  let d = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}
