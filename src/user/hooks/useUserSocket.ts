import { useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
export let globalSocket: Socket | null = null;
let globalSocketUserId: string | null = null;
export function useUserSocket(userId?: string) {
  const socketRef = useRef<Socket | null>(null);

  const [socket, setSocket] = useState<Socket | null>(null);
  const [ready, setReady] = useState(false);

  const [typingUsers, setTypingUsers] = useState<Record<string, boolean>>({});
  const [onlineUsers, setOnlineUsers] = useState<Record<string, boolean>>({});

  const currentRoomRef = useRef<string | null>(null);

  useEffect(() => {
    console.log("🔥 useUserSocket userId:", userId);

    if (!userId) return;
    if (globalSocket && globalSocketUserId !== userId) {
  globalSocket.disconnect();
  globalSocket = null;
  globalSocketUserId = null;
}

   // 🛑 prevent duplicate sockets
// 🛑 Reuse existing socket
if (globalSocket) {
  console.log("🛑 GLOBAL SOCKET EXISTS");

  socketRef.current = globalSocket;
  setSocket(globalSocket);
  setReady(globalSocket.connected);

  // ✅ Always (re)join the user room
  if (globalSocket.connected) {
    console.log("🔄 REJOIN USER ROOM:", userId);

    globalSocket.emit("chat:join", userId);
  } else {
    globalSocket.once("connect", () => {
      console.log("🔄 REJOIN USER ROOM AFTER CONNECT:", userId);

      globalSocket?.emit("chat:join", userId);
    });
  }

  return;
}

    console.log(
      "🌐 CONNECTING TO:",
      import.meta.env.VITE_API_URL
    );

    const s = io(import.meta.env.VITE_API_URL, {
      withCredentials: true,
      transports: ["websocket"],
    });

    socketRef.current = s;
    globalSocket = s;
    globalSocketUserId = userId;
    setSocket(s);

    s.on("connect", () => {
      console.log("✅ SOCKET CONNECTED:", s.id);

      s.emit("chat:join", userId);

      setReady(true);
    });

    s.on("disconnect", () => {
      console.log("❌ SOCKET DISCONNECTED");

      setReady(false);
    });

    s.on(
      "typing:start",
      ({ userId }: { userId: string }) => {
        setTypingUsers((prev) => ({
          ...prev,
          [userId]: true,
        }));
      }
    );

    s.on(
      "typing:stop",
      ({ userId }: { userId: string }) => {
        setTypingUsers((prev) => ({
          ...prev,
          [userId]: false,
        }));
      }
    );

    s.on(
      "presence:update",
      ({
        userId,
        online,
      }: {
        userId: string;
        online: boolean;
      }) => {
        console.log(
          "👤 PRESENCE UPDATE:",
          userId,
          online
        );

        setOnlineUsers((prev) => ({
          ...prev,
          [userId]: online,
        }));
      }
    );

    console.log(
      "🔥 ONLINE USERS STATE:",
      onlineUsers
    );

    return () => {

  console.log("🧹 SOCKET CLEANUP SKIPPED");

};

  }, [userId]);

  const joinConversation = (
    conversationId: string
  ) => {
    if (!socketRef.current) return;

    currentRoomRef.current = conversationId;

    console.log("📥 JOIN ROOM:", conversationId);

    socketRef.current.emit(
      "conversation:join",
      {
        otherUserId: conversationId,
      }
    );
  };

  const leaveConversation = (
    conversationId: string
  ) => {
    if (!socketRef.current) return;

    console.log("📤 LEAVE ROOM:", conversationId);

    socketRef.current.emit(
      "conversation:leave",
      {
        otherUserId: conversationId,
      }
    );

    if (currentRoomRef.current === conversationId) {
      currentRoomRef.current = null;
    }
  };

  const startTyping = (
    conversationId: string
  ) => {
    if (!socketRef.current) return;

    socketRef.current.emit("typing:start", {
      to: conversationId,
    });
  };

  const stopTyping = (
    conversationId: string
  ) => {
    if (!socketRef.current) return;

    socketRef.current.emit("typing:stop", {
      to: conversationId,
    });
  };

  return {
    socket,
    ready,
    typingUsers,
    currentRoomRef,
    onlineUsers,

    joinConversation,
    leaveConversation,

    startTyping,
    stopTyping,
  };
}