'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { brandSchema, contactSchema, createContactSchema } from '@/lib/validations/brand';
import { hashIdentifierForSuppression } from '@/lib/dpdp/hashing';
import { uuidSchema } from '@/lib/validations/common';
import { assertNotViewAsReadOnly } from '@/lib/security/view-as';
import { sanitizeHttpUrl } from '@/lib/security/sanitize';
import { createSafeActionError } from '@/lib/security/safe-errors';
import type { Database } from '@/lib/types/database';

const WHATSAPP_CONSENT_ATTESTATION_TEXT =
  'I confirm this contact has agreed to receive payment communications from me on WhatsApp.';

export type BrandActionResult = {
  success?: boolean;
  brandId?: string;
  contactId?: string;
  error?: string;
  refId?: string;
  fieldErrors?: Record<string, string[]>;
};

export async function createBrandAction(formData: FormData): Promise<BrandActionResult> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Your session has expired. Please sign in again.' };
  }

  const rawData = {
    name: formData.get('name'),
    category: formData.get('category'),
    website: formData.get('website'),
  };

  const validation = brandSchema.safeParse(rawData);
  if (!validation.success) {
    return {
      fieldErrors: validation.error.flatten().fieldErrors,
      error: 'Please resolve the highlighted validation errors.',
    };
  }

  const { name, category, website } = validation.data;

  // Format and normalize website URL safely
  const formattedWebsite = website ? sanitizeHttpUrl(website) : null;

  const { data, error } = await supabase
    .from('brands')
    .insert({
      name,
      category,
      website: formattedWebsite,
      created_by: user.id,
    })
    .select('id')
    .single();

  if (error) {
    return createSafeActionError('createBrandAction', error, 'Unable to create brand. Please try again.');
  }

  revalidatePath('/brands');
  return { success: true, brandId: data.id };
}

export async function updateBrandAction(
  brandId: string,
  formData: FormData
): Promise<BrandActionResult> {
  await assertNotViewAsReadOnly();
  const idValidation = uuidSchema.safeParse(brandId);
  if (!idValidation.success) {
    return { error: 'Invalid Brand ID format.' };
  }
  const cleanBrandId = idValidation.data;

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Your session has expired. Please sign in again.' };
  }

  const rawData = {
    name: formData.get('name'),
    category: formData.get('category'),
    website: formData.get('website'),
  };

  const validation = brandSchema.safeParse(rawData);
  if (!validation.success) {
    return {
      fieldErrors: validation.error.flatten().fieldErrors,
      error: 'Please resolve the highlighted validation errors.',
    };
  }

  const { name, category, website } = validation.data;
  const formattedWebsite = website ? sanitizeHttpUrl(website) : null;

  const { error } = await supabase
    .from('brands')
    .update({
      name,
      category,
      website: formattedWebsite,
      updated_at: new Date().toISOString(),
    })
    .eq('id', cleanBrandId)
    .eq('created_by', user.id);

  if (error) {
    return createSafeActionError('updateBrandAction', error, 'Unable to update brand. Please try again.');
  }

  revalidatePath('/brands');
  revalidatePath(`/brands/${cleanBrandId}`);
  return { success: true };
}

export async function deleteBrandAction(brandId: string): Promise<BrandActionResult> {
  await assertNotViewAsReadOnly();
  const idValidation = uuidSchema.safeParse(brandId);
  if (!idValidation.success) {
    return { error: 'Invalid Brand ID format.' };
  }
  const cleanBrandId = idValidation.data;

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Your session has expired. Please sign in again.' };
  }

  // Check if brand has active deals
  const { data: deals } = await supabase
    .from('deals')
    .select('id')
    .eq('brand_id', cleanBrandId)
    .limit(1);

  if (deals && deals.length > 0) {
    return {
      error:
        'Cannot delete brand because you have logged deals associated with it. Archive or delete those deals first.',
    };
  }

  const { error } = await supabase
    .from('brands')
    .delete()
    .eq('id', cleanBrandId)
    .eq('created_by', user.id);

  if (error) {
    return createSafeActionError('deleteBrandAction', error, 'Unable to delete brand. Please try again.');
  }

  revalidatePath('/brands');
  return { success: true };
}

export async function createContactAction(formData: FormData): Promise<BrandActionResult> {
  await assertNotViewAsReadOnly();
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Your session has expired. Please sign in again.' };
  }

  const rawData = {
    brandId: formData.get('brandId'),
    name: formData.get('name'),
    role: formData.get('role'),
    email: formData.get('email'),
    phone: formData.get('phone'),
    consentWarranty: formData.get('consentWarranty'),
  };

  const validation = createContactSchema.safeParse(rawData);
  if (!validation.success) {
    return {
      fieldErrors: validation.error.flatten().fieldErrors,
      error: 'Please resolve the highlighted validation errors.',
    };
  }

  const { brandId, name, role, email, phone } = validation.data;

  // DPDP Safeguard: Check global suppression list before storing or contacting third party
  try {
    const serviceClient = createServiceClient();
    const emailHash = hashIdentifierForSuppression(email);
    const phoneHash = phone ? hashIdentifierForSuppression(phone) : null;

    const hashesToCheck = [emailHash];
    if (phoneHash) hashesToCheck.push(phoneHash);

    const { data: suppressed } = await serviceClient
      .from('global_suppression_list')
      .select('id, reason')
      .in('identifier_hash', hashesToCheck)
      .limit(1);

    if (suppressed && suppressed.length > 0) {
      return {
        error:
          'This contact email or phone number has exercised their right to opt out or requested suppression from PayTrail notifications and cannot be added.',
      };
    }
  } catch (err) {
    // If suppression lookup fails, fail closed or log
    console.error('Error verifying suppression status in createContactAction:', err);
  }

  const whatsappConsentConfirmed = formData.get('whatsappConsent') === 'on';
  const nowIso = new Date().toISOString();

  const { data, error } = await supabase
    .from('contacts')
    .insert({
      user_id: user.id,
      brand_id: brandId,
      name,
      role,
      email: email.toLowerCase(),
      phone: phone || null,
      consent_warranty_confirmed: true,
      consent_warranty_at: nowIso,
      consent_notice_version: '1.0.0',
      is_opted_out: false,
      whatsapp_consent_at: whatsappConsentConfirmed && phone ? nowIso : null,
      whatsapp_consent_by: whatsappConsentConfirmed && phone ? user.id : null,
      whatsapp_consent_text:
        whatsappConsentConfirmed && phone ? WHATSAPP_CONSENT_ATTESTATION_TEXT : null,
    })
    .select('id')
    .single();

  if (error) {
    return createSafeActionError('createContactAction', error, 'Unable to save contact. Please try again.');
  }

  if (whatsappConsentConfirmed && phone && data?.id) {
    await supabase.from('whatsapp_consent_attestations').insert({
      creator_id: user.id,
      contact_id: data.id,
      attestation_text: WHATSAPP_CONSENT_ATTESTATION_TEXT,
      attested_at: nowIso,
      source: 'contact_create',
    });
  }

  revalidatePath('/brands');
  revalidatePath(`/brands/${brandId}`);
  return { success: true, contactId: data.id };
}

export async function updateContactAction(
  contactId: string,
  formData: FormData
): Promise<BrandActionResult> {
  await assertNotViewAsReadOnly();
  const idValidation = uuidSchema.safeParse(contactId);
  if (!idValidation.success) {
    return { error: 'Invalid Contact ID format.' };
  }
  const cleanContactId = idValidation.data;

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Your session has expired. Please sign in again.' };
  }

  const brandId = formData.get('brandId') as string;
  const rawData = {
    brandId,
    name: formData.get('name'),
    role: formData.get('role'),
    email: formData.get('email'),
    phone: formData.get('phone'),
  };

  const validation = contactSchema.safeParse(rawData);
  if (!validation.success) {
    return {
      fieldErrors: validation.error.flatten().fieldErrors,
      error: 'Please resolve the highlighted validation errors.',
    };
  }

  const { name, role, email, phone } = validation.data;
  const hasWaConsentField = formData.has('whatsappConsent');
  const waConsentChecked = formData.get('whatsappConsent') === 'on';
  const nowIso = new Date().toISOString();

  const updatePayload: Database['public']['Tables']['contacts']['Update'] = {
    name,
    role,
    email: email.toLowerCase(),
    phone: phone || null,
    updated_at: nowIso,
  };

  if (hasWaConsentField) {
    if (waConsentChecked && phone) {
      updatePayload.whatsapp_consent_at = nowIso;
      updatePayload.whatsapp_consent_by = user.id;
      updatePayload.whatsapp_consent_text = WHATSAPP_CONSENT_ATTESTATION_TEXT;
    } else if (!waConsentChecked) {
      updatePayload.whatsapp_consent_at = null;
      updatePayload.whatsapp_consent_by = null;
      updatePayload.whatsapp_consent_text = null;
    }
  }

  const { error } = await supabase
    .from('contacts')
    .update(updatePayload)
    .eq('id', cleanContactId)
    .eq('user_id', user.id);

  if (error) {
    return createSafeActionError('updateContactAction', error, 'Unable to update contact. Please try again.');
  }

  if (hasWaConsentField && waConsentChecked && phone) {
    await supabase.from('whatsapp_consent_attestations').insert({
      creator_id: user.id,
      contact_id: cleanContactId,
      attestation_text: WHATSAPP_CONSENT_ATTESTATION_TEXT,
      attested_at: nowIso,
      source: 'contact_update',
    });
  }

  revalidatePath('/brands');
  if (brandId) {
    revalidatePath(`/brands/${brandId}`);
  }
  return { success: true };
}

export async function deleteContactAction(
  contactId: string,
  brandId?: string
): Promise<BrandActionResult> {
  await assertNotViewAsReadOnly();
  const idValidation = uuidSchema.safeParse(contactId);
  if (!idValidation.success) {
    return { error: 'Invalid Contact ID format.' };
  }
  const cleanContactId = idValidation.data;

  if (brandId) {
    const brandValidation = uuidSchema.safeParse(brandId);
    if (!brandValidation.success) {
      return { error: 'Invalid Brand ID format.' };
    }
  }

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: 'Your session has expired. Please sign in again.' };
  }

  const { error } = await supabase
    .from('contacts')
    .delete()
    .eq('id', cleanContactId)
    .eq('user_id', user.id);

  if (error) {
    return createSafeActionError('deleteContactAction', error, 'Unable to delete contact. Please try again.');
  }

  revalidatePath('/brands');
  if (brandId) {
    revalidatePath(`/brands/${brandId}`);
  }
  return { success: true };
}

