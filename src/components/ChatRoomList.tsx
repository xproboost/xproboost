import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { MessageCircle, Clock } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface ChatRoomListProps {
  onSelectRoom: (roomId: string, title: string) => void;
  selectedRoomId?: string;
  filterByRole?: "client" | "assigned" | "booster";
}

const ChatRoomList = ({ onSelectRoom, selectedRoomId, filterByRole }: ChatRoomListProps) => {
  const { user } = useAuth();
  const [rooms, setRooms] = useState<any[]>([]);
  const [unreadCounts, setUnreadCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

  const fetchRooms = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("chat_rooms")
      .select("*")
      .order("updated_at", { ascending: false });

    let filtered = data || [];
    if (filterByRole === "client") {
      filtered = filtered.filter(r => r.client_user_id === user.id);
    } else if (filterByRole === "assigned" || filterByRole === "booster") {
      filtered = filtered.filter(r => r.assigned_user_id === user.id);
    }

    setRooms(filtered);

    // Get unread counts
    const roomIds = filtered.map(r => r.id);
    if (roomIds.length > 0) {
      const { data: msgs } = await supabase
        .from("chat_messages")
        .select("room_id")
        .in("room_id", roomIds)
        .neq("sender_user_id", user.id)
        .eq("is_read", false);

      const counts: Record<string, number> = {};
      (msgs || []).forEach(m => { counts[m.room_id] = (counts[m.room_id] || 0) + 1; });
      setUnreadCounts(counts);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchRooms();

    const channel = supabase
      .channel("chat-rooms-list")
      .on("postgres_changes", { event: "*", schema: "public", table: "chat_rooms" }, () => fetchRooms())
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages" }, () => fetchRooms())
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user]);

  if (loading) {
    return (
      <div className="flex justify-center py-8">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (rooms.length === 0) {
    return (
      <div className="text-center text-muted-foreground py-12 text-sm">
        <MessageCircle className="h-8 w-8 mx-auto mb-2 opacity-30" />
        لا توجد محادثات
      </div>
    );
  }

  return (
    <div className="space-y-1">
      {rooms.map((room, i) => {
        const isSelected = room.id === selectedRoomId;
        const unread = unreadCounts[room.id] || 0;
        return (
          <motion.button
            key={room.id}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.03 }}
            onClick={() => onSelectRoom(room.id, room.title)}
            className={cn(
              "w-full flex items-center gap-3 rounded-lg px-3 py-3 text-right transition-all",
              isSelected
                ? "bg-primary/15 border border-primary/30"
                : "hover:bg-secondary/50 border border-transparent"
            )}
          >
            <div className={cn(
              "flex h-9 w-9 items-center justify-center rounded-full flex-shrink-0",
              room.status === "open" ? "bg-green-500/20" : "bg-muted"
            )}>
              <MessageCircle className={cn("h-4 w-4", room.status === "open" ? "text-green-400" : "text-muted-foreground")} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium truncate">{room.title}</p>
                {unread > 0 && (
                  <Badge className="bg-primary text-primary-foreground text-[10px] h-5 min-w-5 flex items-center justify-center">
                    {unread}
                  </Badge>
                )}
              </div>
              <div className="flex items-center gap-1 mt-0.5">
                <Clock className="h-3 w-3 text-muted-foreground/50" />
                <span className="text-[10px] text-muted-foreground">
                  {new Date(room.updated_at).toLocaleDateString("ar", { month: "short", day: "numeric" })}
                </span>
                <Badge variant="outline" className={cn(
                  "text-[9px] px-1.5 py-0 h-4 mr-1",
                  room.status === "open" ? "text-green-400 border-green-400/30" : "text-muted-foreground"
                )}>
                  {room.status === "open" ? "مفتوحة" : "مغلقة"}
                </Badge>
              </div>
            </div>
          </motion.button>
        );
      })}
    </div>
  );
};

export default ChatRoomList;
