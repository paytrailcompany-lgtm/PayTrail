import { MetaCloudByoProvider } from './meta-cloud-byo';
import type { IWhatsAppProvider } from '../types';

let cachedProvider: IWhatsAppProvider | null = null;

/**
 * Returns the configured WhatsApp provider instance.
 * Defaults to the direct Meta Cloud API BYO provider ('meta_cloud_byo').
 */
export function getWhatsAppProvider(providerId: string = 'meta_cloud_byo'): IWhatsAppProvider {
  if (providerId === 'meta_cloud_byo') {
    if (!cachedProvider) {
      cachedProvider = new MetaCloudByoProvider();
    }
    return cachedProvider;
  }

  throw new Error(`Unsupported WhatsApp provider ID: '${providerId}'`);
}

export { MetaCloudByoProvider };
