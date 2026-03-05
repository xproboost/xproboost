import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import ChatWindow from "@/components/ChatWindow";
import ChatRoomList from "@/components/ChatRoomList";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { MessageCircle, ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import xproLogo from "@/assets/xpro-logo.png";
import { LogOut } from "lucide-react";
import { motion } from "framer-motion";

const ClientChat = () => {
  const { user, signOut } = useAuth();
  const [selectedRoom, setSelectedRoom] = useState<{ id: string; title: string } | null>(null);

  return (
    <div className="min-h-screen bg-background circuit-pattern" dir="rtl">
      <nav className="sticky top-0 z-20 border-b border-border/30 bg-background/90 backdrop-blur-lg">
        <div className="max-w-6xl mx-auto flex items-center justify-between px-4 py-3">
          <Link to="/client" className="flex items-center gap-2">
            <img src={xproLogo} alt="XproBOOST" className="h-9" />
          </Link>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" asChild>
              <Link to="/client">
                <ArrowRight className="h-4 w-4 ml-1" />
                لوحة التحكم
              </Link>
            </Button>
            <Button variant="ghost" size="sm" onClick={signOut} className="text-muted-foreground hover:text-destructive">
              <LogOut className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </nav>

      <div className="max-w-6xl mx-auto p-4 md:p-6">
        <motion.h1 initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="font-display text-2xl font-bold flex items-center gap-2 mb-4">
          <MessageCircle className="h-6 w-6 text-primary" />
          محادثاتي
        </motion.h1>

        <div className="grid lg:grid-cols-[280px_1fr] gap-4 h-[calc(100vh-11rem)]">
          <Card className="glass-card overflow-hidden">
            <CardContent className="p-2 overflow-y-auto h-full">
              <ChatRoomList
                onSelectRoom={(id, title) => setSelectedRoom({ id, title })}
                selectedRoomId={selectedRoom?.id}
                filterByRole="client"
              />
            </CardContent>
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
    </div>
  );
};

export default ClientChat;
