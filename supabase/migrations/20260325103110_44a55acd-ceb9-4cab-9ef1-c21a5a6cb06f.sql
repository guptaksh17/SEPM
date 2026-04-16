-- Fix facility_inventory: any authenticated user at the entity should update status
DROP POLICY "Owner can update inventory" ON public.facility_inventory;
CREATE POLICY "Authenticated can update inventory"
ON public.facility_inventory FOR UPDATE TO authenticated
USING (true)
WITH CHECK (true);

-- Fix certificates: add WITH CHECK to prevent changing issuer_id
DROP POLICY "Certifiers can update certificates" ON public.certificates;
CREATE POLICY "Certifiers can update certificates"
ON public.certificates FOR UPDATE TO authenticated
USING (auth.uid() = issuer_id)
WITH CHECK (auth.uid() = issuer_id);