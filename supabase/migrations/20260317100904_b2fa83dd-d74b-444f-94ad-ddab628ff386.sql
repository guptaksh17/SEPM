
-- Create role enum
CREATE TYPE public.app_role AS ENUM ('farmer', 'logistics', 'inspector', 'manufacturer', 'certifier', 'regulator');

-- Profiles table
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  role app_role NOT NULL DEFAULT 'farmer',
  full_name TEXT NOT NULL DEFAULT '',
  organization TEXT DEFAULT '',
  location TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own profile" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY "Public can read profiles" ON public.profiles FOR SELECT TO anon USING (true);

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, role)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', ''), COALESCE((NEW.raw_user_meta_data->>'role')::app_role, 'farmer'));
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Herb Batches
CREATE TABLE public.herb_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id TEXT UNIQUE NOT NULL,
  herb_name TEXT NOT NULL,
  quantity TEXT NOT NULL,
  harvest_date DATE NOT NULL DEFAULT CURRENT_DATE,
  gps_lat DOUBLE PRECISION,
  gps_lng DOUBLE PRECISION,
  farmer_id UUID REFERENCES auth.users(id) NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'in_transit', 'qa_pending', 'approved', 'rejected', 'formulated')),
  formulated_into TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.herb_batches ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can read batches" ON public.herb_batches FOR SELECT TO authenticated USING (true);
CREATE POLICY "Anon can read batches" ON public.herb_batches FOR SELECT TO anon USING (true);
CREATE POLICY "Farmers can insert batches" ON public.herb_batches FOR INSERT TO authenticated WITH CHECK (auth.uid() = farmer_id);
CREATE POLICY "Farmers can update own batches" ON public.herb_batches FOR UPDATE TO authenticated USING (auth.uid() = farmer_id);

-- Ledger Events (append-only)
CREATE TABLE public.ledger_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id TEXT NOT NULL REFERENCES public.herb_batches(batch_id),
  timestamp TIMESTAMPTZ NOT NULL DEFAULT now(),
  user_id UUID REFERENCES auth.users(id) NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN ('HARVEST', 'TRANSIT', 'QA_TEST', 'FORMULATION', 'CERTIFICATION')),
  payload JSONB NOT NULL DEFAULT '{}',
  prev_hash TEXT NOT NULL DEFAULT '',
  immutable_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.ledger_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read events" ON public.ledger_events FOR SELECT TO authenticated USING (true);
CREATE POLICY "Anon can read events" ON public.ledger_events FOR SELECT TO anon USING (true);
CREATE POLICY "Authenticated can insert events" ON public.ledger_events FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- NO UPDATE OR DELETE policies - immutable ledger

-- Certificates
CREATE TABLE public.certificates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  issuer_id UUID REFERENCES auth.users(id) NOT NULL,
  target_type TEXT NOT NULL CHECK (target_type IN ('farmer', 'batch')),
  target_id TEXT NOT NULL,
  cert_type TEXT NOT NULL DEFAULT 'organic',
  issue_date DATE NOT NULL DEFAULT CURRENT_DATE,
  expiry_date DATE NOT NULL,
  status TEXT NOT NULL DEFAULT 'valid' CHECK (status IN ('valid', 'revoked')),
  ipfs_hash TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read certificates" ON public.certificates FOR SELECT TO authenticated USING (true);
CREATE POLICY "Anon can read certificates" ON public.certificates FOR SELECT TO anon USING (true);
CREATE POLICY "Certifiers can insert certificates" ON public.certificates FOR INSERT TO authenticated WITH CHECK (auth.uid() = issuer_id);
CREATE POLICY "Certifiers can update certificates" ON public.certificates FOR UPDATE TO authenticated USING (auth.uid() = issuer_id);

-- Finished products (manufacturer)
CREATE TABLE public.finished_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_batch_id TEXT UNIQUE NOT NULL,
  product_name TEXT NOT NULL,
  manufacturer_id UUID REFERENCES auth.users(id) NOT NULL,
  source_batch_ids TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.finished_products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read products" ON public.finished_products FOR SELECT TO authenticated USING (true);
CREATE POLICY "Anon can read products" ON public.finished_products FOR SELECT TO anon USING (true);
CREATE POLICY "Manufacturers can insert products" ON public.finished_products FOR INSERT TO authenticated WITH CHECK (auth.uid() = manufacturer_id);
