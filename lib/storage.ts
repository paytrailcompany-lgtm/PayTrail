import 'server-only';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { logger } from '@/lib/logger';

const INVOICE_BUCKET = 'invoices';
const DEFAULT_EXPIRY_SECONDS = 900; // 15 minutes

export interface SignedUrlResult {
  signedUrl: string | null;
  error?: string;
}

/**
 * Generates an expiring signed download/view URL for an invoice PDF.
 * Uses strict 15-minute token expiry to prevent public asset leakage.
 */
export async function createInvoiceSignedUrl(
  filePath: string,
  expiresInSeconds: number = DEFAULT_EXPIRY_SECONDS
): Promise<SignedUrlResult> {
  try {
    const supabase = await createClient();

    const { data, error } = await supabase.storage
      .from(INVOICE_BUCKET)
      .createSignedUrl(filePath, expiresInSeconds);

    if (error) {
      logger.error('Failed to create storage signed URL', error, { filePath });
      return { signedUrl: null, error: error.message };
    }

    return { signedUrl: data.signedUrl };
  } catch (err) {
    logger.error('Exception generating signed URL', err, { filePath });
    return { signedUrl: null, error: 'Could not generate secure file URL.' };
  }
}

/**
 * Uploads an invoice PDF to the private storage bucket under the creator's folder:
 * Path format: `${userId}/${invoiceId}.pdf`
 */
export async function uploadInvoicePdf(
  userId: string,
  invoiceId: string,
  pdfBuffer: Uint8Array | Buffer
): Promise<{ path: string | null; error?: string }> {
  try {
    const serviceClient = createServiceClient();
    const filePath = `${userId}/${invoiceId}.pdf`;

    const { error } = await serviceClient.storage
      .from(INVOICE_BUCKET)
      .upload(filePath, pdfBuffer, {
        contentType: 'application/pdf',
        upsert: true,
      });

    if (error) {
      logger.error('Failed to upload invoice PDF to storage', error, { userId, invoiceId });
      return { path: null, error: error.message };
    }

    return { path: filePath };
  } catch (err) {
    logger.error('Exception uploading invoice PDF', err, { userId, invoiceId });
    return { path: null, error: 'Failed to upload PDF file.' };
  }
}

/**
 * Deletes an invoice PDF from private storage
 */
export async function deleteInvoicePdf(filePath: string): Promise<{ success: boolean; error?: string }> {
  try {
    const serviceClient = createServiceClient();
    const { error } = await serviceClient.storage.from(INVOICE_BUCKET).remove([filePath]);

    if (error) {
      logger.error('Failed to delete invoice PDF from storage', error, { filePath });
      return { success: false, error: error.message };
    }

    return { success: true };
  } catch (err) {
    logger.error('Exception deleting invoice PDF', err, { filePath });
    return { success: false, error: 'Failed to delete PDF file.' };
  }
}

