
-- 1. Create entities table (farms, labs, transport companies, factories, certifying bodies)
CREATE TABLE public.entities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL,
  entity_type text NOT NULL CHECK (entity_type IN ('farm', 'lab', 'transport', 'factory', 'certifier', 'regulator')),
  name text NOT NULL,
  license_number text DEFAULT '',
  location text DEFAULT '',
  total_acres numeric DEFAULT NULL,
  organic_certified boolean DEFAULT false,
  gmp_license text DEFAULT '',
  accreditation text DEFAULT '',
  details jsonb DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.entities ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone authenticated can read entities" ON public.entities FOR SELECT TO authenticated USING (true);
CREATE POLICY "Anon can read entities" ON public.entities FOR SELECT TO anon USING (true);
CREATE POLICY "Owner can insert entity" ON public.entities FOR INSERT TO authenticated WITH CHECK (auth.uid() = owner_id);
CREATE POLICY "Owner can update entity" ON public.entities FOR UPDATE TO authenticated USING (auth.uid() = owner_id);

-- 2. Create crops table (farmer's crop master list)
CREATE TABLE public.crops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_id uuid NOT NULL REFERENCES public.entities(id) ON DELETE CASCADE,
  species text NOT NULL,
  planted_date date NOT NULL DEFAULT CURRENT_DATE,
  expected_yield text DEFAULT '',
  status text NOT NULL DEFAULT 'active',
  notes text DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.crops ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated can read crops" ON public.crops FOR SELECT TO authenticated USING (true);
CREATE POLICY "Entity owner can insert crops" ON public.crops FOR INSERT TO authenticated
  WITH CHECK (entity_id IN (SELECT id FROM public.entities WHERE owner_id = auth.uid()));
CREATE POLICY "Entity owner can update crops" ON public.crops FOR UPDATE TO authenticated
  USING (entity_id IN (SELECT id FROM public.entities WHERE owner_id = auth.uid()));

-- 3. Create batch_custody table (chain of custody tracking)
CREATE TABLE public.batch_custody (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id text NOT NULL,
  entity_id uuid NOT NULL REFERENCES public.entities(id),
  custody_type text NOT NULL CHECK (custody_type IN ('pickup', 'dropoff')),
  location text DEFAULT '',
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.batch_custody ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated can read custody" ON public.batch_custody FOR SELECT TO authenticated USING (true);
CREATE POLICY "Anon can read custody" ON public.batch_custody FOR SELECT TO anon USING (true);
CREATE POLICY "User can insert custody" ON public.batch_custody FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- 4. Create facility_inventory table (manufacturer inbound)
CREATE TABLE public.facility_inventory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_id uuid NOT NULL REFERENCES public.entities(id),
  batch_id text NOT NULL,
  received_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  user_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.facility_inventory ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Authenticated can read inventory" ON public.facility_inventory FOR SELECT TO authenticated USING (true);
CREATE POLICY "Owner can insert inventory" ON public.facility_inventory FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Owner can update inventory" ON public.facility_inventory FOR UPDATE TO authenticated USING (auth.uid() = user_id);

-- 5. Add entity_id and crop_id to herb_batches
ALTER TABLE public.herb_batches ADD COLUMN entity_id uuid REFERENCES public.entities(id);
ALTER TABLE public.herb_batches ADD COLUMN crop_id uuid REFERENCES public.crops(id);
ALTER TABLE public.herb_batches ADD COLUMN photo_urls text[] DEFAULT '{}';

-- 6. Add entity_id to profiles
ALTER TABLE public.profiles ADD COLUMN entity_id uuid REFERENCES public.entities(id);

-- 7. Update herb_batches update policy to allow any authenticated user to update status
DROP POLICY "Farmers can update own batches" ON public.herb_batches;
CREATE POLICY "Authenticated can update batches" ON public.herb_batches FOR UPDATE TO authenticated USING (true);

-- 8. Add current_holder_entity_id to herb_batches for tracking custody
ALTER TABLE public.herb_batches ADD COLUMN current_holder_entity_id uuid REFERENCES public.entities(id);
