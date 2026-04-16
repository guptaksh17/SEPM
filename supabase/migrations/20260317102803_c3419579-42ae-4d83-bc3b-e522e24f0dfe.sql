
-- Fix overly permissive UPDATE on herb_batches: restrict what can be changed
DROP POLICY "Authenticated can update batches" ON public.herb_batches;
CREATE POLICY "Authenticated can update batches" ON public.herb_batches 
  FOR UPDATE TO authenticated 
  USING (true)
  WITH CHECK (farmer_id = (SELECT farmer_id FROM public.herb_batches WHERE batch_id = herb_batches.batch_id LIMIT 1));
