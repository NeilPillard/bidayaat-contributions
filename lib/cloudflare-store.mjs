import { getCloudflareContext } from '@opennextjs/cloudflare';

export function cloudflareStore() {
  if (globalThis.navigator?.userAgent !== 'Cloudflare-Workers') return null;

  const { BIDAYAAT_DATA } = getCloudflareContext().env;
  if (!BIDAYAAT_DATA) throw new Error('Missing Bidayaat storage binding.');
  return BIDAYAAT_DATA;
}
