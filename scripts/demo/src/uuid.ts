import { createHash } from 'node:crypto';

// Fixed namespace for every previa demo id, apart from the content ones. Never change it: it would move every row.
const NAMESPACE = '3b8e2f41-6c7d-4e19-a0b5-8d2c9e7f1a64';

// RFC 4122 UUID v5: the same name always gives the same id.
export function uuidV5(name: string): string {
  const hash = createHash('sha1')
    .update(Buffer.from(NAMESPACE.replaceAll('-', ''), 'hex'))
    .update(name, 'utf8')
    .digest()
    .subarray(0, 16);
  hash[6] = (hash[6]! & 0x0f) | 0x50;
  hash[8] = (hash[8]! & 0x3f) | 0x80;
  const hex = hash.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
