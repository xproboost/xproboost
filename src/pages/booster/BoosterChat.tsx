import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import BoosterLayout from "@/components/BoosterLayout";
import ChatWindow from "@/components/ChatWindow";
import ChatRoomList from "@/components/ChatRoomList";
import { Card } from "@/components/ui/card";
import { MessageCircle } from "lucide-react";
import { motion } from "framer-motion";

const BoosterChat = () => {
  const { user } = useAuth();
  const [selectedRoom, setSelectedRoom] = useState<{ id: string; title: string } | null>(null);

  return (
    <BoosterLayout>
      <div className="space-y-4">
        <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="font-display text-2xl font-bold flex items-center gap-2">
          <MessageCircle className="h-6 w-6 text-primary" />
          المحادثات
        </motion.h1>

        <div className="grid lg:grid-cols-[280px_1fr] gap-4 h-[calc(100vh-12rem)]">
          <Card className="glass-card overflow-hidden">
            <div className="p-2 overflow-y-auto h-full">
              <ChatRoomList
                onSelectRoom={(id, title) => setSelectedRoom({ id, title })}
                selectedRoomId={selectedRoom?.id}
                filterByRole="booster"
              />
            </div>
          </Card>

          <Card className="glass-card overflow-hidden">
            {selectedRoom ? (
              <ChatWindow roomId={selectedRoom.id} roomTitle={selectedRoom.title} />
            ) : (
              <div className="flex items-center justify-center h-full text-muted-foreground text-sm">
                <div className="text-center">
                  <MessageCircle className="h-12 w-12 mx-auto mb-3 opacity-20" />
                  <p>اختر محادثة للبدء</p>
                </div>
              </div>
            )}
          </Card>
        </div>
      </div>
    </BoosterLayout>
  );
};

export default BoosterChat;
