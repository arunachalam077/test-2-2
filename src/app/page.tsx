"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { io, Socket } from "socket.io-client";

type ChatMessage = {
  id: string;
  roomId: string;
  username: string;
  text: string;
  timestamp: number;
};

export default function Home() {
  const [serverUrl, setServerUrl] = useState("http://localhost:4000");
  const [externalIp, setExternalIp] = useState("");
  const [roomId, setRoomId] = useState("general");
  const [username, setUsername] = useState("");
  const [connected, setConnected] = useState(false);
  const [joined, setJoined] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");

  const socketRef = useRef<Socket | null>(null);

  const socket = useMemo(() => {
    if (typeof window === "undefined") return null;
    if (!socketRef.current) {
      socketRef.current = io(serverUrl, {
        transports: ["websocket"],
        autoConnect: false,
        withCredentials: true,
      });
    }
    return socketRef.current;
  }, [serverUrl]);

  useEffect(() => {
    // Get external IP for external connections
    fetch('https://api.ipify.org?format=json')
      .then(res => res.json())
      .then(data => setExternalIp(data.ip))
      .catch(() => setExternalIp("Unable to get IP"));
  }, []);

  useEffect(() => {
    if (!socket) return;

    const onConnect = () => {
      console.log('Connected to Socket.IO server');
      setConnected(true);
    };
    const onDisconnect = () => {
      console.log('Disconnected from Socket.IO server');
      setConnected(false);
      setJoined(false);
    };
    const onMessage = (msg: ChatMessage) => {
      setMessages((prev) => [...prev, msg]);
    };
    const onSystem = (text: string) => {
      setMessages((prev) => [
        ...prev,
        {
          id: `sys-${Date.now()}`,
          roomId,
          username: "system",
          text,
          timestamp: Date.now(),
        },
      ]);
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("message", onMessage);
    socket.on("system", onSystem);
    socket.on("connect_error", (error: Error) => {
      console.error('Connection error:', error);
    });

    socket.connect();

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("message", onMessage);
      socket.off("system", onSystem);
      socket.disconnect();
    };
  }, [socket, roomId]);

  const joinRoom = () => {
    if (!socket || !roomId) return;
    socket.emit("join", { roomId, username: username || undefined });
    setJoined(true);
    setMessages([]);
  };

  const leaveRoom = () => {
    if (!socket || !roomId) return;
    socket.emit("leave", { roomId });
    setJoined(false);
  };

  const sendMessage = () => {
    if (!socket || !joined || !input.trim()) return;
    socket.emit("message", { roomId, text: input.trim() });
    setInput("");
  };

  return (
    <div className="font-sans min-h-screen p-6 max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold mb-4">Group Chat (Socket.IO)</h1>

      <div className="grid gap-3 sm:grid-cols-2 mb-4">
        <label className="flex flex-col gap-1">
          <span className="text-sm text-gray-600">Server URL</span>
          <input
            className="border rounded px-3 py-2"
            value={serverUrl}
            onChange={(e) => setServerUrl(e.target.value)}
            placeholder="http://localhost:4000"
          />
          {externalIp && (
            <span className="text-xs text-gray-500">
              External: http://{externalIp}:4000
            </span>
          )}
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm text-gray-600">Room ID</span>
          <input
            className="border rounded px-3 py-2"
            value={roomId}
            onChange={(e) => setRoomId(e.target.value)}
            placeholder="general"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-sm text-gray-600">Username</span>
          <input
            className="border rounded px-3 py-2"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Your name"
          />
        </label>
        <div className="flex items-end gap-2">
          {!joined ? (
            <button
              className="bg-blue-600 text-white rounded px-4 py-2 disabled:opacity-50"
              onClick={joinRoom}
              disabled={!connected}
            >
              Join
            </button>
          ) : (
            <button
              className="bg-gray-200 rounded px-4 py-2"
              onClick={leaveRoom}
            >
              Leave
            </button>
          )}
          <span className="text-sm text-gray-600">
            {connected ? "Connected" : "Connecting..."}
          </span>
        </div>
      </div>

      <div className="border rounded h-[50vh] p-3 overflow-y-auto mb-3 bg-white text-black">
        {messages.length === 0 ? (
          <div className="text-gray-400 text-sm">No messages yet</div>
        ) : (
          <ul className="space-y-2">
            {messages.map((m) => (
              <li key={m.id} className="text-sm">
                <span className="font-semibold mr-2">{m.username}:</span>
                <span>{m.text}</span>
                <span className="text-gray-400 ml-2">
                  {new Date(m.timestamp).toLocaleTimeString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex gap-2">
        <input
          className="border rounded px-3 py-2 flex-1"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Type a message"
          onKeyDown={(e) => {
            if (e.key === "Enter") sendMessage();
          }}
        />
        <button
          className="bg-green-600 text-white rounded px-4 py-2 disabled:opacity-50"
          onClick={sendMessage}
          disabled={!joined}
        >
          Send
        </button>
      </div>
    </div>
  );
}
