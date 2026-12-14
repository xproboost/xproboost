import { useState } from "react";
import EmployeeLayout from "@/components/EmployeeLayout";
import ChatWindow from "@/components/ChatWindow";
import ChatRoomList from "@/components/ChatRoomList";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { MessageCircle, Users } from "lucide-react";

const EmployeeChat = () => {
  const [selectedRoom, setSelectedRoom] = useState<{ id: string; title: string } | null>(null);

  return (
    <EmployeeLayout>
      <div className="space-y-4">
        <h1 className="font-display text-2xl font-bold flex items-center gap-2">
          <MessageCircle className="h-6 w-6 text-primary" />
          المحادثات
        </h1>

        <div className="grid lg:grid-cols-[300px_1fr] gap-4 h-[calc(100vh-12rem)]">
          <Card className="glass-card overflow-hidden">
            <CardHeader className="py-3">
              <CardTitle className="font-display text-sm flex items-center gap-2">
                <Users className="h-4 w-4 text-primary" />
                المحادثات المتاحة
              </CardTitle>
            </CardHeader>
            <CardContent className="p-2 overflow-y-auto max-h-[calc(100vh-16rem)]">
              <ChatRoomList
                onSelectRoom={(id, title) => setSelectedRoom({ id, title })}
                selectedRoomId={selectedRoom?.id}
                filterByRole="assigned"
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
    </EmployeeLayout>
  );
};

export default EmployeeChat;
