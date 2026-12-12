export async function cloudflareStore() {
  if (globalThis.navigator?.userAgent !== 'Cloudflare-Workers') return null;

  const { getCloudflareContext } = await import('@opennextjs/cloudflare');
  const { BIDAYAAT_DATA } = getCloudflareContext().env;
  if (!BIDAYAAT_DATA) throw new Error('Missing Bidayaat storage binding.');
  return BIDAYAAT_DATA;
}
