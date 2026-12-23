import {
  useState,
  useEffect,
  useRef,
} from "react";
import { useParams, useNavigate } from "react-router-dom";
import apiClient from "../services/apiClient";
import axios from "axios";
import UnlockFeatureModal from "./components/UnlockFeatureModal";
import ReportUserModal from "./components/ReportUserModal";

import { useUserChat } from "./hooks/useUserChat";
import { useUserAuth } from "./context/UserAuthContext";
import { supabase } from "../lib/supabaseClient";
import toast from "react-hot-toast";
import { useUserSocket } from "./hooks/useUserSocket";
type ChatMessage = {
  id: string;
  text?: string;
  imageUrl?: string;
  audioUrl?: string;
  senderId: string;
  receiverId: string;
  read?: boolean;
  createdAt: string;
  reaction?: string;

  sender?: {
    photos?: { url: string }[];
  };
};

function resolvePhotoUrl(photo: any) {
  if (!photo) return null;

  const url =
    typeof photo === "string"
      ? photo
      : photo.url;

  if (!url) return null;

  if (url.startsWith("http")) return url;

  const { data } = supabase.storage.from("photos").getPublicUrl(url);
  return data.publicUrl;
}

function formatTime(date: string) {
  return new Date(date).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function Avatar({
  src,
  fallback,
}: {
  src?: string | null;
  fallback: string;
}) {
  if (src) {
    return (
      <img
        src={src}
        className="w-8 h-8 rounded-full object-cover"
      />
    );
  }

  return (
    <div className="w-8 h-8 rounded-full bg-gray-600 flex items-center justify-center text-white text-xs">
      {fallback}
    </div>
  );
}

export default function ChatPage() {
    const navigate = useNavigate();

  const [showChatMenu, setShowChatMenu] = useState(false);
  const [isBlocking, setIsBlocking] = useState(false);
  const [reportTarget, setReportTarget] = useState<{ id: string; name: string } | null>(null);
  const { id: otherUserId } = useParams<{ id: string }>();
  const userId = otherUserId ?? null;

  const { authUser } = useUserAuth();
const meId = authUser?.id ?? null;

const {
  socket,
  ready,
} = useUserSocket(authUser?.id);

const [liveMessages, setLiveMessages] = useState<ChatMessage[]>([]);
const { data } = useUserChat(userId);

  const messages = [...new Map(
  liveMessages.map((m) => [m.id, m])
).values()];

  const [text, setText] = useState("");
  const [isTyping, setIsTyping] = useState(false);

  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [showUnlockModal, setShowUnlockModal] = useState(false);
  // 🔥 REQUIRED FOR SMART REQUEST BUTTON
  const [requestMap, setRequestMap] = useState<Record<string, string>>({});

  // 🎤 MICROPHONE (ADDED ONLY)
  const [recording, setRecording] = useState(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const hasSentRef = useRef(false);
  const sendingRef = useRef(false);
  async function startRecording() {
    if (!userId || approvedChatUserId !== userId) return;
    try {
      hasSentRef.current = false;

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });

      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = async () => {
        if (hasSentRef.current) return;
        hasSentRef.current = true;

        const blob = new Blob(audioChunksRef.current, {
          type: "audio/webm",
        });

        const filePath = `chat-audio/audio-${Date.now()}.webm`;

        const { error } = await supabase.storage
          .from("photos")
          .upload(filePath, blob);

        if (error) return;

        const { data } = supabase.storage
          .from("photos")
          .getPublicUrl(filePath);

        const res = await axios.post(
          `${import.meta.env.VITE_API_URL}/api/messages/${userId}`,
          {
            text: null,
            audioUrl: data.publicUrl,
          },
          { withCredentials: true }
        );

      };

      recorder.start();
      setRecording(true);
    } catch (err) {
      console.error("Mic error", err);
    }
  }

  function stopRecording() {
    if (!mediaRecorderRef.current) return;
    if (mediaRecorderRef.current.state === "inactive") return;

    mediaRecorderRef.current.stop();
    setRecording(false);
  }

  const bottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const quickReactions = ["❤️", "😂", "🔥", "👍"];

  // PROFILE STATE
  const [selectedUser, setSelectedUser] = useState<string | null>(null);
  const [profileData, setProfileData] = useState<any | null>(null);
  const [requesting, setRequesting] = useState(false);
  // 🔥 CHAT HEADER USER
const [otherUser, setOtherUser] = useState<any | null>(null);
const [approvedChatUserId, setApprovedChatUserId] =
  useState<string | null>(null);
const [chatLoadFailed, setChatLoadFailed] = useState(false);

function closeUnavailableChat() {
  setApprovedChatUserId(null);
  setLiveMessages([]);
  setOtherUser(null);
  setText("");
  setSelectedImage(null);
  setSelectedUser(null);
  setProfileData(null);
  setShowChatMenu(false);
  setReportTarget(null);
  toast.error("This conversation is unavailable.");
  navigate("/user/messages", { replace: true });
}
 async function openProfile(userId: string) {
  try {
    const res = await axios.get(
      `${import.meta.env.VITE_API_URL}/api/profile/${userId}`,
      { withCredentials: true }
    );

    setProfileData(res.data);
    setSelectedUser(userId);

    // 🔥 load request state
    const reqRes = await axios.get(
      `${import.meta.env.VITE_API_URL}/api/photo-access/mine`,
      { withCredentials: true }
    );

    const map: Record<string, string> = {};

    reqRes.data.forEach((r: any) => {
      map[r.photoId] = r.status;
    });

    setRequestMap(prev => {
  const merged = { ...prev };

  Object.entries(map).forEach(([photoId, status]) => {
    merged[photoId] = status;
  });

  return merged;
});
  } catch (err) {
    console.error("Failed to load profile", err);
  }
}

async function requestAccess(photoId: string, ownerId: string) {
  try {
    // optimistic (instant)
    setRequestMap(prev => ({
      ...prev,
      [photoId]: "pending"
    }));

    await axios.post(
      `${import.meta.env.VITE_API_URL}/api/photo-access/request`,
      {
        photoId,
        ownerId
      },
      { withCredentials: true }
    );

    // 🔥 FORCE CONFIRM (this is the missing piece)
    setRequestMap(prev => ({
      ...prev,
      [photoId]: "pending"
    }));

  } catch (err) {
    console.error("Request failed", err);

    setRequestMap(prev => {
      const copy = { ...prev };
      delete copy[photoId];
      return copy;
    });
  }
}
 

  // BLOCK CHAT MEMBER
  async function handleBlockUser() {
    if (!userId || userId === meId || isBlocking) return;

    const memberName =
      otherUser?.username ||
      otherUser?.name ||
      "this member";

    const confirmed = window.confirm(
      `Block ${memberName}?\n\nYou will no longer be able to interact with each other through LynQ.`
    );

    if (!confirmed) return;

    setIsBlocking(true);

    try {
      await apiClient.post("/api/block", {
        targetId: userId,
      });

      setShowChatMenu(false);
      closeProfile();
      setLiveMessages([]);

      toast.success(`${memberName} has been blocked.`);

      navigate("/user/messages", { replace: true });
    } catch (err) {
      console.error("Failed to block member:", err);

      toast.error(
        "Unable to block this member. Please try again."
      );
    } finally {
      setIsBlocking(false);
    }
  }



function closeProfile() {
  setSelectedUser(null);
  setProfileData(null);
}

useEffect(() => {

  if (!data?.messages) return;

  setLiveMessages(
    data.messages as ChatMessage[]
  );

}, [data?.messages]);
  
  

useEffect(() => {
  if (!userId) return;
  let cancelled = false;
  let checking = false;
  let initial = true;
  setOtherUser(null);
  setApprovedChatUserId(null);
  setChatLoadFailed(false);
  setReportTarget(null);
  setLiveMessages([]);

  async function checkAccess() {
    if (checking || cancelled) return;
    checking = true;
    try {
      const [profile, conversation] = await Promise.all([
        apiClient.get(`/api/profile/${userId}`),
        apiClient.get(`/api/messages/${userId}`),
      ]);
      if (cancelled) return;
      if (initial) {
        setLiveMessages(conversation.data.messages ?? []);
        initial = false;
      }
      setOtherUser(profile.data);
      setApprovedChatUserId(userId);
      setChatLoadFailed(false);
    } catch (err) {
      if (cancelled) return;
      setApprovedChatUserId(null);
      const status = axios.isAxiosError(err) ? err.response?.status : undefined;
      if (status === 403 || status === 404) {
        closeUnavailableChat();
      } else {
        setChatLoadFailed(true);
        console.error("Failed to check conversation access:", err);
      }
    } finally {
      checking = false;
    }
  }

  void checkAccess();
  const timer = window.setInterval(checkAccess, 30000);
  return () => {
    cancelled = true;
    window.clearInterval(timer);
  };
}, [userId, navigate]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [liveMessages]);

 useEffect(() => {

  if (!socket || !ready || !userId || approvedChatUserId !== userId) {
    return;
  }


  socket.emit("conversation:join", {
    otherUserId: userId,
  });

  return () => {


    socket.emit("conversation:leave", {
      otherUserId: userId,
    });
  };

}, [socket, ready, userId, approvedChatUserId]);

useEffect(() => {

  if (!socket || !ready || !userId || approvedChatUserId !== userId) {
    return;
  }

  socket.emit("message:read", {
    otherUserId: userId,
  });

}, [socket, ready, userId, liveMessages.length, approvedChatUserId]);

 useEffect(() => {

  if (!socket || !ready || !userId || approvedChatUserId !== userId) {
    return;
  }

  const handleMessage = (msg: ChatMessage) => {
    if (!((msg.senderId === meId && msg.receiverId === userId) ||
          (msg.senderId === userId && msg.receiverId === meId))) return;


    setLiveMessages((prev) => {

      // 🚫 SAME MESSAGE ID
      if (prev.some((m) => m.id === msg.id)) {
        return prev;
      }

      // 🚫 SAME MESSAGE CONTENT/TIMING
      const duplicate = prev.some(
        (m) =>
          m.senderId === msg.senderId &&
          m.text === msg.text &&
          Math.abs(
            new Date(m.createdAt).getTime() -
            new Date(msg.createdAt).getTime()
          ) < 5000
      );

      if (duplicate) {
        return prev;
      }

      return [...prev, msg];
    });
  };
console.log(
  "🔥 message:new listeners BEFORE:",
  socket.listeners("message:new").length
);
 socket.on("message:new", handleMessage);

socket.on(
  "message:reaction:update",
  ({
    messageId,
    emoji,
  }) => {

    setLiveMessages(prev =>
      prev.map(msg =>
        msg.id === messageId
          ? {
              ...msg,
              reaction: emoji,
            }
          : msg
      )
    );
  }
);

socket.on("typing:start", ({ fromUserId }) => {
  if (fromUserId === userId) {
    setIsTyping(true);
  }
});

socket.on("typing:stop", ({ fromUserId }) => {
  if (fromUserId === userId) {
    setIsTyping(false);
  }
});

  return () => {

    socket.off("message:new", handleMessage);

socket.off("message:reaction:update");

    socket.off("typing:start");

    socket.off("typing:stop");
  };

}, [socket, ready, userId, approvedChatUserId, meId]);
  
  useEffect(() => {
  if (!socket) return;

  // 📩 NEW REQUEST (for photo owner)
  socket.on("photo:request:new", () => {
    toast("📩 New photo request");
  });

  // ✅ APPROVED
  socket.on("photo:request:approved", ({ photoId }) => {
    setRequestMap((prev) => ({
      ...prev,
      [photoId]: "approved",
    }));

    toast.success("Access granted 🎉");
  });

  // ❌ DENIED
  socket.on("photo:request:denied", ({ photoId }) => {
    setRequestMap((prev) => ({
      ...prev,
      [photoId]: "denied",
    }));

    toast.error("Request denied");
  });

  return () => {
    socket.off("photo:request:new");
    socket.off("photo:request:approved");
    socket.off("photo:request:denied");
  };
}, [socket]);

  const addReaction = (
  messageId: string,
  emoji: string
) => {

  console.log("🔥 EMITTING REACTION", {
  socketId: socket?.id,
  connected: socket?.connected,
  messageId,
  emoji,
  otherUserId: userId,
  socketExists: !!socket,
  ready,
});
  if (!socket || !userId) {
    console.log("❌ NO SOCKET");
    return;
  }

  socket.emit(
    "message:reaction",
    {
      messageId,
      emoji,
      otherUserId: userId,
    }
  );

  console.log("✅ REACTION EMITTED");
};

  async function sendMessage() {
if ((!text.trim() && !selectedImage) || !userId || approvedChatUserId !== userId) {
  return;
}

if (sendingRef.current) {
  return;
}

sendingRef.current = true;
    try {
      let imageUrl: string | null = null;

      if (selectedImage) {
        const fileExt = selectedImage.name.split(".").pop();
        const fileName = `${Date.now()}-${Math.random()}.${fileExt}`;
        const filePath = `chat-images/${fileName}`;

        const { error } = await supabase.storage
          .from("photos")
          .upload(filePath, selectedImage);

        if (error) return;

        const { data } = supabase.storage
          .from("photos")
          .getPublicUrl(filePath);

        imageUrl = data.publicUrl;
      }
      const res = await axios.post(
        `${import.meta.env.VITE_API_URL}/api/messages/${userId}`,
        {
          text: text.trim() || null,
          imageUrl,
        },
        { withCredentials: true }
      );
      console.log("🔥 REST RESPONSE:", res.data.id);
      console.log("✅ POST COMPLETE");
setLiveMessages((prev) => {

  if (prev.find((m) => m.id === res.data.id)) {
    return prev;
  }

  return [...prev, res.data];
});
setText("");
setSelectedImage(null);

sendingRef.current = false;

} catch (err: any) {

  sendingRef.current = false;

  if (
    err.response?.data?.code === "MESSAGE_LIMIT_REACHED"
  ) {
    setShowUnlockModal(true);
    return;
  }

  if (err.response?.data?.code === "USER_BLOCKED" ||
      err.response?.data?.code === "CONVERSATION_FORBIDDEN" ||
      err.response?.status === 404) {
    closeUnavailableChat();
    return;
  }
  if (err.response?.status === 403) {
    // Other 403 responses may be verification restrictions.
    toast.error("Unable to send this message.");
    return;
  }
  console.error("SEND FAILED:", err);
  toast.error("Unable to send this message. Please try again.");

}
  }

  if (!userId || approvedChatUserId !== userId) {
    return (
      <div className="flex flex-col h-full bg-black text-white items-center justify-center">
        <p className="text-white/60">
          {chatLoadFailed ? "Unable to load conversation." : "Loading conversation..."}
        </p>
        <button onClick={() => navigate("/user/messages", { replace: true })}
          className="mt-4 text-pink-400">Back to Messages</button>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-black text-white">
      

      {/* CHAT HEADER */}
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10 bg-black shrink-0">

        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate("/user/messages")}
            className="text-white text-2xl"
            aria-label="Back to messages"
          >
            ←
          </button>

          <button
            type="button"
            onClick={() => userId && openProfile(userId)}
            className="flex items-center gap-3 min-w-0 text-left"
          >
            <Avatar
              src={resolvePhotoUrl(otherUser?.photos?.[0])}
              fallback="U"
            />

            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <span className="font-semibold truncate">
                  {otherUser?.username ||
                    otherUser?.name ||
                    "LynQ Member"}
                </span>

                {otherUser?.verified && (
                  <span
                    className="bg-blue-500 text-white rounded-full w-4 h-4 flex items-center justify-center text-xs shrink-0"
                    title="Verified Member"
                  >
                    ✓
                  </span>
                )}
              </div>

              {authUser?.verified && otherUser && (
                <div className="flex items-center gap-1.5 mt-1">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      otherUser.lastActiveAt &&
                      Date.now() -
                        new Date(
                          otherUser.lastActiveAt
                        ).getTime() <
                        120000
                        ? "bg-green-500"
                        : "bg-gray-500"
                    }`}
                  />

                  <span className="text-xs text-white/60">
                    {otherUser.lastActiveAt &&
                    Date.now() -
                      new Date(
                        otherUser.lastActiveAt
                      ).getTime() <
                      120000
                      ? "Online"
                      : "Offline"}
                  </span>
                </div>
              )}
            </div>
          </button>
        </div>

        {/* CHAT OPTIONS */}
        <div className="relative shrink-0 z-30">
          <button
            type="button"
            onClick={() =>
              setShowChatMenu((previous) => !previous)
            }
            disabled={isBlocking}
            aria-label="Conversation options"
            aria-expanded={showChatMenu}
            className="text-3xl px-3 py-1 rounded-lg hover:bg-white/10"
          >
            ⋮
          </button>

          {showChatMenu && (
            <div className="absolute right-0 top-full mt-2 w-48 bg-zinc-900 border border-white/10 rounded-xl shadow-xl overflow-hidden">
              <button
                type="button"
                onClick={() => {
                  setShowChatMenu(false);
                  if (userId) openProfile(userId);
                }}
                disabled={isBlocking}
                className="w-full text-left px-4 py-3 hover:bg-white/10"
              >
                View Profile
              </button>

              <button
                type="button"
                onClick={handleBlockUser}
                disabled={isBlocking}
                className="w-full text-left px-4 py-3 text-red-400 hover:bg-red-500/10 border-t border-white/10 disabled:opacity-50"
              >
                {isBlocking ? "Blocking..." : "Block User"}
              </button>

              <button
                type="button"
                disabled={isBlocking || !userId || userId === meId}
                onClick={() => {
                  if (!userId || userId === meId) return;
                  setShowChatMenu(false);
                  setReportTarget({
                    id: userId,
                    name: otherUser?.username || otherUser?.name || "this member",
                  });
                }}
                className="w-full text-left px-4 py-3 text-red-400 hover:bg-red-500/10 border-t border-white/10 disabled:opacity-50"
              >
                Report User
              </button>
            </div>
          )}
        </div>
      </div>



      <div className="flex-1 overflow-y-auto px-4 py-6">
       {messages.map((msg) => {
  const mine = msg.senderId === meId;

  const avatarUrl = resolvePhotoUrl(
    msg.sender?.photos?.[0]
  );

  return (
    <div
      key={msg.id}
      className={`flex mb-3 items-end gap-2 ${
        mine
          ? "justify-end"
          : "justify-start"
      }`}
    >
      {!mine && (
        <div
          onClick={() =>
            openProfile(msg.senderId)
          }
          className="cursor-pointer"
        >
          <Avatar
            src={avatarUrl}
            fallback="U"
          />
        </div>
      )}

      <div className="max-w-[70%]">
        <div
          className={`px-4 py-2 rounded-2xl ${
            mine
              ? "bg-pink-500"
              : "bg-white/10"
          }`}
        >
          {msg.imageUrl && (
            <img
              src={msg.imageUrl}
              className="mb-2 rounded-lg"
            />
          )}

          {msg.audioUrl && (
            <audio controls className="mb-2">
              <source
                src={msg.audioUrl}
                type="audio/webm"
              />
            </audio>
          )}

          {msg.text}
        </div>

        {msg.reaction && (
  <div className="mt-1 text-lg">
    {msg.reaction}
  </div>
)}

   <div className="flex gap-2 mt-1">
  {quickReactions.map((emoji) => (
    <button
      key={emoji}
      onClick={() => {
        console.log("❤️ BUTTON CLICKED", {
          messageId: msg.id,
          emoji,
        });

        addReaction(msg.id, emoji);
      }}
      className="text-sm opacity-60 hover:opacity-100"
    >
      {emoji}
    </button>
  ))}
</div>    

        <div className="text-xs text-white/40 mt-1 flex items-center gap-2">
  <span>{formatTime(msg.createdAt)}</span>

  {mine && authUser?.verified && (
  <span className="text-pink-400">
    {msg.read ? "Seen" : "Sent"}
  </span>
)}
</div>
      </div>

      {mine && (
        <div
          onClick={() =>
            openProfile(authUser?.id!)
          }
          className="cursor-pointer"
        >
          <Avatar
            src={resolvePhotoUrl(
              authUser?.photos?.[0]
            )}
            fallback="ME"
          />
        </div>
      )}
    </div>
  );
})}
 {authUser?.verified && isTyping && (
  <div className="text-white/50 text-sm px-2 pb-2">
    typing...
  </div>
)}   

<div ref={bottomRef} />
      </div>

      {/* ✅ PROFILE MODAL (ADDED BACK WITH REQUEST ACCESS) */}
      {selectedUser && profileData && (
        <div className="fixed inset-0 bg-black/90 z-50 overflow-y-auto">
          <button
            onClick={closeProfile}
            className="absolute top-6 right-6 text-white text-3xl"
          >
            ✕
          </button>

          <div className="max-w-md mx-auto pt-16 pb-24 text-white px-4">

            <h2 className="text-2xl font-bold">
              {profileData.username || profileData.name}
              {profileData.age && `, ${profileData.age}`}
            </h2>

            {profileData.location && (
              <p className="text-white/60 mt-1">{profileData.location}</p>
            )}

            {profileData.bio && (
              <p className="mt-3 text-white/80">{profileData.bio}</p>
            )}

            {Array.isArray(profileData.prompts) && profileData.prompts.length > 0 && (
              <div className="mt-4 space-y-3">
                {profileData.prompts.map((p: any, i: number) => (
                  <div key={i} className="bg-white/5 p-3 rounded-xl">
                    <p className="text-xs text-white/50">{p.question}</p>
                    <p>{p.answer}</p>
                  </div>
                ))}
              </div>
            )}

            {Array.isArray(profileData.photos) &&
              profileData.photos.map((p: any, i: number) => {
                
                console.log("PHOTO:", p);
                console.log("PHOTO ID:", p?.id);
                console.log("STATUS:", requestMap[p?.id]);
                
                const isPrivate = typeof p === "object" && p.isPrivate;
                const url = typeof p === "string" ? p : p.url;

                return (
                  <div key={i} className="relative mt-4">
                    <img
                      src={url}
                      className={`w-full rounded-xl ${
                        isPrivate ? "blur-xl" : ""
                      }`}
                    />

                    {isPrivate && (
  <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/50 rounded-xl">

    {/* NOT REQUESTED */}
    {!requestMap[p.id] && (
      <button
        onClick={() => requestAccess(p.id, profileData.id)}
        className="bg-pink-500 px-4 py-2 rounded"
      >
        Request Access
      </button>
    )}

    {/* PENDING */}
    {requestMap[p.id] === "pending" && (
      <button
        disabled
        className="bg-gray-500 px-4 py-2 rounded opacity-70"
      >
        Requested
      </button>
    )}

    {/* APPROVED */}
    {requestMap[p.id] === "approved" && (
      <div className="text-green-400 text-sm">
        Access granted
      </div>
    )}

  </div>
)}
                  </div>
                );
              })}

          </div>
        </div>
      )}

      {/* INPUT BAR WITH FIXED MIC */}
      <div className="p-4 flex items-center gap-2">
<button
  onClick={() => {
    if (!authUser?.verified) {
      setShowUnlockModal(true);
      return;
    }

    fileInputRef.current?.click();
  }}
>
  📎
</button>
        <button
          onPointerDown={(e) => {
  e.stopPropagation();

  if (!authUser?.verified) {
    setShowUnlockModal(true);
    return;
  }

  startRecording();
}}
          onPointerUp={(e) => {
            e.stopPropagation();
            stopRecording();
          }}
          onPointerLeave={stopRecording}
          className={recording ? "text-red-500" : ""}
        >
          🎤
        </button>

        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          onChange={(e) =>
            setSelectedImage(e.target.files?.[0] || null)
          }
        />

        <input
          value={text}
          onChange={(e) => {
  const value = e.target.value;

  setText(value);

  if (!socket || !userId) return;

  socket.emit("typing:start", {
    to: userId,
  });

  if (typingTimeoutRef.current) {
    clearTimeout(typingTimeoutRef.current);
  }

  typingTimeoutRef.current = setTimeout(() => {
    socket.emit("typing:stop", {
      to: userId,
    });
  }, 1200);
}}
          className="flex-1 bg-[#1a1a1a] px-4 py-3 rounded-xl"
        />

        <button
          onClick={sendMessage}
          className="bg-pink-500 px-4 rounded-xl"
        >
          Send
        </button>
      </div>
      {reportTarget && reportTarget.id === userId && (
        <ReportUserModal
          open={true}
          targetId={reportTarget.id}
          memberName={reportTarget.name}
          onClose={() => setReportTarget(null)}
        />
      )}
      <UnlockFeatureModal
        open={showUnlockModal}
        icon="💬"
        title="Unlock Unlimited Messaging"
        description="You've reached today's message limit. Verify your profile to continue chatting without limits."
        benefits={[
  "Unlimited Messaging",
  "Photo Messages",
  "Voice Messages",
  "Read Receipts",
  "Typing Indicators",
  "Private Photos",
  "Reveal Everyone Who Likes You",
  "Unlimited Invites",
  "Personal Invites",
  "Verified Badge",
]}
        buttonText="Verify My Profile"
        onClose={() => setShowUnlockModal(false)}
        onUnlock={() => {
          setShowUnlockModal(false);

          // Later we'll navigate to verification.
          alert("Open verification");
        }}
      />
    </div>
  );
}