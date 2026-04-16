DROP POLICY "Authenticated can update batches" ON public.herb_batches;

CREATE POLICY "Authenticated can update batches"
ON public.herb_batches FOR UPDATE TO authenticated
USING (true)
WITH CHECK (true);