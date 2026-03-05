import { useEffect, useState, useRef } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Send, MessageCircle } from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface ChatWindowProps {
  roomId: string;
  roomTitle?: string;
}

const ChatWindow = ({ roomId, roomTitle }: ChatWindowProps) => {
  const { user } = useAuth();
  const [messages, setMessages] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [profiles, setProfiles] = useState<Record<string, string>>({});
  const bottomRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    if (!roomId) return;

    const fetchMessages = async () => {
      const { data } = await supabase
        .from("chat_messages")
        .select("*")
        .eq("room_id", roomId)
        .order("created_at", { ascending: true });
      setMessages(data || []);

      // Fetch unique sender profiles
      const senderIds = [...new Set((data || []).map(m => m.sender_user_id))];
      if (senderIds.length > 0) {
        const { data: profs } = await supabase
          .from("profiles")
          .select("user_id, display_name")
          .in("user_id", senderIds);
        const map: Record<string, string> = {};
        (profs || []).forEach(p => { map[p.user_id] = p.display_name || "مستخدم"; });
        setProfiles(map);
      }

      // Mark as read
      if (user) {
        await supabase
          .from("chat_messages")
          .update({ is_read: true })
          .eq("room_id", roomId)
          .neq("sender_user_id", user.id)
          .eq("is_read", false);
      }
    };

    fetchMessages();

    const channel = supabase
      .channel(`chat-${roomId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "chat_messages", filter: `room_id=eq.${roomId}` }, (payload) => {
        setMessages(prev => [...prev, payload.new]);
        // Fetch profile if unknown
        const sid = (payload.new as any).sender_user_id;
        if (!profiles[sid]) {
          supabase.from("profiles").select("user_id, display_name").eq("user_id", sid).single().then(({ data }) => {
            if (data) setProfiles(prev => ({ ...prev, [data.user_id]: data.display_name || "مستخدم" }));
          });
        }
        // Mark as read if not sender
        if (user && sid !== user.id) {
          supabase.from("chat_messages").update({ is_read: true }).eq("id", (payload.new as any).id);
        }
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [roomId, user]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async () => {
    if (!newMessage.trim() || !user || sending) return;
    setSending(true);
    const msg = newMessage.trim();
    setNewMessage("");

    await supabase.from("chat_messages").insert({
      room_id: roomId,
      sender_user_id: user.id,
      message: msg,
    });

    setSending(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      {roomTitle && (
        <div className="flex items-center gap-2 px-4 py-3 border-b border-border/30 bg-secondary/30">
          <MessageCircle className="h-4 w-4 text-primary" />
          <span className="font-display font-bold text-sm">{roomTitle}</span>
        </div>
      )}

      {/* Messages */}
      <ScrollArea className="flex-1 p-4">
        <div className="space-y-3 min-h-0">
          {messages.length === 0 && (
            <div className="text-center text-muted-foreground py-12 text-sm">
              لا توجد رسائل بعد. ابدأ المحادثة!
            </div>
          )}
          {messages.map((msg, i) => {
            const isMe = msg.sender_user_id === user?.id;
            const senderName = profiles[msg.sender_user_id] || "مستخدم";
            return (
              <motion.div
                key={msg.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(i * 0.02, 0.3) }}
                className={cn("flex", isMe ? "justify-start" : "justify-end")}
              >
                <div className={cn(
                  "max-w-[75%] rounded-2xl px-4 py-2.5",
                  isMe
                    ? "bg-primary/20 border border-primary/30 rounded-br-sm"
                    : "bg-secondary/60 border border-border/30 rounded-bl-sm"
                )}>
                  {!isMe && (
                    <p className="text-[10px] font-medium text-muted-foreground mb-0.5">{senderName}</p>
                  )}
                  <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.message}</p>
                  <p className="text-[10px] text-muted-foreground/60 mt-1 text-left">
                    {new Date(msg.created_at).toLocaleTimeString("ar", { hour: "2-digit", minute: "2-digit" })}
                    {isMe && msg.is_read && " ✓✓"}
                  </p>
                </div>
              </motion.div>
            );
          })}
          <div ref={bottomRef} />
        </div>
      </ScrollArea>

      {/* Input */}
      <div className="flex items-center gap-2 p-3 border-t border-border/30 bg-secondary/20">
        <Input
          value={newMessage}
          onChange={e => setNewMessage(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="اكتب رسالتك..."
          className="flex-1 bg-background/50"
          dir="rtl"
        />
        <Button
          size="icon"
          onClick={handleSend}
          disabled={!newMessage.trim() || sending}
          className="glow-primary flex-shrink-0"
        >
          <Send className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
};

export default ChatWindow;
