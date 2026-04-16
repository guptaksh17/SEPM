
-- Fix 1: Drop the unsafe UPDATE policy and recreate with role protection
DROP POLICY "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile" ON public.profiles
FOR UPDATE TO authenticated
USING (auth.uid() = id)
WITH CHECK (role = (SELECT role FROM public.profiles WHERE id = auth.uid()));

-- Fix 2: Drop the overly permissive anon SELECT policy
DROP POLICY "Public can read profiles" ON public.profiles;
