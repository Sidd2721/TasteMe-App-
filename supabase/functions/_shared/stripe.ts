function textEncoder() {
  return new TextEncoder();
}

function toHex(bytes: ArrayBuffer) {
  return Array.from(new Uint8Array(bytes)).map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function safeEqual(left: string, right: string) {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index += 1) mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return mismatch === 0;
}

export async function stripeSignature(payload: string, timestamp: string, secret: string) {
  const key = await crypto.subtle.importKey('raw', textEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return toHex(await crypto.subtle.sign('HMAC', key, textEncoder().encode(`${timestamp}.${payload}`)));
}

export function stripeForm(params: Record<string, string>) {
  return new URLSearchParams(params).toString();
}

export function stripeAuth(secret: string) {
  return `Basic ${btoa(`${secret}:`)}`;
}
