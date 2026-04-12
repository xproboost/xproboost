
-- Allow public (anonymous) users to read active games
CREATE POLICY "Public can view active games"
ON public.games
FOR SELECT
TO anon, authenticated
USING (is_active = true);

-- Allow public to view active packages
CREATE POLICY "Public can view active packages"
ON public.packages
FOR SELECT
TO anon, authenticated
USING (is_active = true);

-- Allow public to count orders (for stats)
CREATE POLICY "Public can view orders for stats"
ON public.orders
FOR SELECT
TO anon
USING (true);

-- Allow public to count bot_users (for stats)  
CREATE POLICY "Public can view bot_users for stats"
ON public.bot_users
FOR SELECT
TO anon
USING (true);
