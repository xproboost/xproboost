-- Create public storage bucket for payment proofs
INSERT INTO storage.buckets (id, name, public) VALUES ('payment-proofs', 'payment-proofs', true);

-- Allow authenticated users to view payment proofs
CREATE POLICY "Authenticated users can view payment proofs"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'payment-proofs');

-- Allow service role / anon to insert (bot uses service role)
CREATE POLICY "Anyone can upload payment proofs"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'payment-proofs');

-- Allow service role to delete
CREATE POLICY "Service role can delete payment proofs"
ON storage.objects FOR DELETE
USING (bucket_id = 'payment-proofs');