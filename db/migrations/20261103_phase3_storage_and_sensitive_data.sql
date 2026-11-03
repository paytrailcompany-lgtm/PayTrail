-- ==============================================================================
-- PayTrail Security Hardening Migration - Phase 3: Sensitive Data & Private Storage
-- Configures Private Storage Bucket for Invoices with Signed URLs and Strict Storage RLS
-- ==============================================================================

-- 1. Create Private Storage Bucket for Invoices
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'invoices',
    'invoices',
    false,
    10485760, -- 10MB limit
    ARRAY['application/pdf']::text[]
)
ON CONFLICT (id) DO UPDATE SET
    public = false,
    file_size_limit = 10485760,
    allowed_mime_types = ARRAY['application/pdf']::text[];

-- 2. Ensure RLS is enabled on storage.objects
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

-- 3. Storage Policies: Isolated by Top-Level Folder = User ID
-- Policy: Only deal/invoice creator can read or download their invoice files
DROP POLICY IF EXISTS "Creator can read own invoice files" ON storage.objects;
CREATE POLICY "Creator can read own invoice files"
    ON storage.objects FOR SELECT
    TO authenticated
    USING (
        bucket_id = 'invoices' AND
        (storage.foldername(name))[1] = auth.uid()::text
    );

-- Policy: Only deal creator can upload invoice files into their user directory
DROP POLICY IF EXISTS "Creator can upload own invoice files" ON storage.objects;
CREATE POLICY "Creator can upload own invoice files"
    ON storage.objects FOR INSERT
    TO authenticated
    WITH CHECK (
        bucket_id = 'invoices' AND
        (storage.foldername(name))[1] = auth.uid()::text
    );

-- Policy: Only deal creator can update their own invoice files
DROP POLICY IF EXISTS "Creator can update own invoice files" ON storage.objects;
CREATE POLICY "Creator can update own invoice files"
    ON storage.objects FOR UPDATE
    TO authenticated
    USING (
        bucket_id = 'invoices' AND
        (storage.foldername(name))[1] = auth.uid()::text
    )
    WITH CHECK (
        bucket_id = 'invoices' AND
        (storage.foldername(name))[1] = auth.uid()::text
    );

-- Policy: Only deal creator can delete their own invoice files
DROP POLICY IF EXISTS "Creator can delete own invoice files" ON storage.objects;
CREATE POLICY "Creator can delete own invoice files"
    ON storage.objects FOR DELETE
    TO authenticated
    USING (
        bucket_id = 'invoices' AND
        (storage.foldername(name))[1] = auth.uid()::text
    );

