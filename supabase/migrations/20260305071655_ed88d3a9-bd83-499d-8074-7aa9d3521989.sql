
-- Chat rooms: admin creates and assigns client to booster/employee
CREATE TABLE public.chat_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL DEFAULT 'محادثة جديدة',
  order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  client_user_id uuid NOT NULL,
  assigned_user_id uuid,
  status text NOT NULL DEFAULT 'open',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Chat messages
CREATE TABLE public.chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.chat_rooms(id) ON DELETE CASCADE,
  sender_user_id uuid NOT NULL,
  message text NOT NULL,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.chat_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

-- RLS: Users can view rooms they're part of
CREATE POLICY "Users can view their rooms" ON public.chat_rooms
  FOR SELECT TO authenticated
  USING (
    auth.uid() = client_user_id 
    OR auth.uid() = assigned_user_id 
    OR public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'employee')
  );

-- RLS: Only admins can create rooms
CREATE POLICY "Admins can create rooms" ON public.chat_rooms
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- RLS: Admins can update rooms
CREATE POLICY "Admins can update rooms" ON public.chat_rooms
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- RLS: Users can view messages in their rooms
CREATE POLICY "Users can view room messages" ON public.chat_messages
  FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.chat_rooms 
      WHERE id = room_id 
      AND (
        client_user_id = auth.uid() 
        OR assigned_user_id = auth.uid() 
        OR public.has_role(auth.uid(), 'admin')
        OR public.has_role(auth.uid(), 'employee')
      )
    )
  );

-- RLS: Room participants can send messages
CREATE POLICY "Participants can send messages" ON public.chat_messages
  FOR INSERT TO authenticated
  WITH CHECK (
    sender_user_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.chat_rooms 
      WHERE id = room_id 
      AND (
        client_user_id = auth.uid() 
        OR assigned_user_id = auth.uid() 
        OR public.has_role(auth.uid(), 'admin')
        OR public.has_role(auth.uid(), 'employee')
      )
    )
  );

-- RLS: Users can mark messages as read
CREATE POLICY "Users can update read status" ON public.chat_messages
  FOR UPDATE TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.chat_rooms 
      WHERE id = room_id 
      AND (client_user_id = auth.uid() OR assigned_user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))
    )
  );

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.chat_rooms;

-- Updated_at trigger
CREATE TRIGGER update_chat_rooms_updated_at
  BEFORE UPDATE ON public.chat_rooms
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
