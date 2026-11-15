'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { brandSchema, contactSchema } from '@/lib/validations/brand';
import { uuidSchema } from '@/lib/validations/common';
import { assertNotViewAsReadOnly } from '@/lib/security/view-as';
import { sanitizeHttpUrl } from '@/lib/security/sanitize';

export type BrandActionResult = {
  success?: boolean;
  brandId?: string;
  contactId?: string;
  error?: string;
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
    return { error: `Failed to create brand: ${error.message}` };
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
    return { error: `Failed to update brand: ${error.message}` };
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
    return { error: `Failed to delete brand: ${error.message}` };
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
  };

  const validation = contactSchema.safeParse(rawData);
  if (!validation.success) {
    return {
      fieldErrors: validation.error.flatten().fieldErrors,
      error: 'Please resolve the highlighted validation errors.',
    };
  }

  const { brandId, name, role, email, phone } = validation.data;

  const { data, error } = await supabase
    .from('contacts')
    .insert({
      user_id: user.id,
      brand_id: brandId,
      name,
      role,
      email: email.toLowerCase(),
      phone: phone || null,
    })
    .select('id')
    .single();

  if (error) {
    return { error: `Failed to save contact: ${error.message}` };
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

  const { error } = await supabase
    .from('contacts')
    .update({
      name,
      role,
      email: email.toLowerCase(),
      phone: phone || null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', cleanContactId)
    .eq('user_id', user.id);

  if (error) {
    return { error: `Failed to update contact: ${error.message}` };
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
    return { error: `Failed to delete contact: ${error.message}` };
  }

  revalidatePath('/brands');
  if (brandId) {
    revalidatePath(`/brands/${brandId}`);
  }
  return { success: true };
}

