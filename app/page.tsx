"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useSocket } from "@/hooks/useSocket";

interface Session {
  id: string;
  name: string;
  phone: string;
  createdAt: string;
}

interface Message {
  id: string;
  phoneNumber: string;
  from: "user" | "ai";
  type: string;
  status: "send" | "proceed" | "failed";
  dt: string;
  message: string;
  session: string;
  createdAt: string;
}

export default function Home() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [currentSession, setCurrentSession] = useState<Session | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [showSidebar, setShowSidebar] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [errorModal, setErrorModal] = useState<{ open: boolean; message: string }>({
    open: false,
    message: "",
  });

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const socket = useSocket();

  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, []);

  // Load sessions on mount
  useEffect(() => {
    loadSessions();
  }, []);

  // Socket event listeners
  useEffect(() => {
    if (!socket) return;

    const handleMessage = (msg: Message) => {
      console.log("Socket message received:", msg);

      // Handle thinking state
      if (msg.from === "ai" && msg.status === "send") {
        setIsThinking(false);
      }

      setMessages((prev) => {
        // Check if message already exists (update scenario)
        const existingIndex = prev.findIndex((m) => m.id === msg.id);

        if (msg.status === "proceed" && msg.from === "ai") {
          setIsThinking(true);
          // Don't add proceed messages as text bubbles
          return prev;
        }

        if (msg.status === "send" && msg.from === "ai") {
          setIsThinking(false);
        }

        if (existingIndex >= 0) {
          // Update existing message
          const updated = [...prev];
          updated[existingIndex] = msg;
          return updated;
        }

        // Add new message
        return [...prev, msg];
      });
    };

    const handleMessageError = (data: { id: string; error: string }) => {
      console.error("Message Error received:", data);
      setMessages((prev) => prev.filter((m) => m.id !== data.id));
      setIsThinking(false);
      setErrorModal({ open: true, message: data.error || "Terjadi kesalahan pada server AI." });
    };

    socket.on("message", handleMessage);
    socket.on("message_error", handleMessageError);

    return () => {
      socket.off("message", handleMessage);
      socket.off("message_error", handleMessageError);
    };
  }, [socket]);

  // Scroll to bottom when messages change
  useEffect(() => {
    scrollToBottom();
  }, [messages, isThinking, scrollToBottom]);

  async function loadSessions() {
    try {
      const resp = await fetch("/api/sessions");
      const data = await resp.json();
      setSessions(data);
    } catch (e) {
      console.error("Failed to load sessions", e);
    }
  }

  async function selectSession(session: Session) {
    setCurrentSession(session);
    setIsThinking(false);
    setShowSidebar(false);

    // Join socket room
    socket?.emit("join-room", session.id);

    // Load messages
    try {
      const resp = await fetch(`/api/chat/${session.id}`);
      const data: Message[] = await resp.json();

      // Filter out proceed messages and render, but show thinking if last is proceed
      const visibleMessages: Message[] = [];
      let shouldShowThinking = false;

      data.forEach((msg, idx) => {
        if (msg.status === "proceed") {
          if (idx === data.length - 1) {
            shouldShowThinking = true;
          }
        } else {
          visibleMessages.push(msg);
        }
      });

      setMessages(visibleMessages);
      setIsThinking(shouldShowThinking);
    } catch (e) {
      console.error("Failed to load messages", e);
    }

    // Reload sessions to update highlight
    loadSessions();
  }

  async function sendMessage() {
    if (!inputText.trim() || !currentSession) return;

    const text = inputText.trim();
    setInputText("");

    try {
      const response = await fetch(`/api/chat/${currentSession.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, from: "user" }),
      });

      if (!response.ok) {
        setIsThinking(false);
        console.warn("Server responded with error", response.status);

        let errorMessage = "Gagal mengirim pesan.";
        try {
          const errorData = await response.json();
          errorMessage = errorData.message || errorData.error || errorMessage;
        } catch (e) {
          // Ignore JSON parse error
        }

        setErrorModal({ open: true, message: errorMessage });
        return;
      }


    } catch (e) {
      console.warn("Failed to send message", e);
      setIsThinking(false);
      setErrorModal({ open: true, message: "Gagal mengirim pesan. Periksa koneksi internet Anda." });
    }
  }

  async function createSession() {
    if (!newName.trim() || !newPhone.trim()) {
      alert("Please fill all fields");
      return;
    }

    try {
      const resp = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName.trim(), phone: newPhone.trim() }),
      });
      const session = await resp.json();

      setNewName("");
      setNewPhone("");
      setShowModal(false);
      selectSession(session);
    } catch (e) {
      console.error("Failed to create session", e);
    }
  }

  function handleKeyPress(e: React.KeyboardEvent) {
    if (e.key === "Enter") sendMessage();
  }

  return (
    <div className="flex h-screen overflow-hidden relative">
      {/* Error Modal */}
      {errorModal.open && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[70] flex items-center justify-center p-4">
          <div className="glass w-full max-w-md rounded-3xl p-8 shadow-2xl border border-red-500/30 animate-fade-in-up">
            <div className="flex flex-col items-center text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-red-500/20 flex items-center justify-center mb-2">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="w-8 h-8 text-red-500"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                  />
                </svg>
              </div>
              <h3 className="text-2xl font-bold text-white">Error</h3>
              <p className="text-slate-300">{errorModal.message}</p>
              <button
                onClick={() => setErrorModal({ ...errorModal, open: false })}
                className="w-full py-3 bg-red-500/20 hover:bg-red-500/30 text-red-400 border border-red-500/50 rounded-xl font-bold transition-all mt-4 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New Session Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
          <div className="glass w-full max-w-md rounded-3xl p-8 shadow-2xl border border-white/10 animate-fade-in-up">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-2xl font-bold">New Session</h3>
              <button
                onClick={() => setShowModal(false)}
                className="p-2 hover:bg-white/5 rounded-full text-slate-400 cursor-pointer"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="w-6 h-6"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-1">
                  Name
                </label>
                <input
                  type="text"
                  id="new-session-name"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="John Doe"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 outline-none focus:ring-2 ring-primary/50 transition-all"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-400 mb-1">
                  Phone Number
                </label>
                <input
                  type="text"
                  id="new-session-phone"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="08123456789"
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 outline-none focus:ring-2 ring-primary/50 transition-all"
                />
              </div>
              <button
                onClick={createSession}
                className="w-full py-4 bg-primary hover:bg-secondary text-white rounded-xl font-bold transition-all shadow-lg shadow-primary/20 active:scale-95 mt-4 cursor-pointer"
              >
                Create Session
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Sidebar Overlay */}
      {showSidebar && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setShowSidebar(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 w-80 glass flex flex-col transition-all duration-300 transform z-50 border-r border-white/10 shadow-2xl lg:shadow-none lg:static lg:translate-x-0 ${showSidebar ? "translate-x-0" : "-translate-x-full"
          }`}
      >
        <div className="p-6 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/20 rounded-xl">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="w-6 h-6 text-primary"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z"
                />
              </svg>
            </div>
            <h2 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-white/60">
              Sessions
            </h2>
          </div>
          <button
            onClick={() => setShowSidebar(false)}
            className="lg:hidden p-2 hover:bg-white/5 rounded-lg text-slate-400 cursor-pointer"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="w-6 h-6"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        <div
          id="session-list"
          className="flex-1 overflow-y-auto p-4 space-y-2 custom-scrollbar"
        >
          {sessions.map((session) => (
            <button
              key={session.id}
              onClick={() => selectSession(session)}
              className={`w-full p-4 rounded-2xl transition-all duration-200 group flex items-start gap-3 cursor-pointer ${currentSession?.id === session.id
                ? "bg-primary/20 border border-primary/30"
                : "hover:bg-white/5 border border-transparent"
                }`}
            >
              <div className="w-10 h-10 rounded-full bg-slate-700 flex items-center justify-center text-sm font-semibold shrink-0 group-hover:scale-110 transition-transform">
                {session.name.charAt(0)}
              </div>
              <div className="text-left overflow-hidden">
                <p className="font-medium text-slate-100">{session.name}</p>
                <p className="text-xs text-slate-400 truncate">
                  {session.phone}
                </p>
              </div>
            </button>
          ))}
        </div>

        <div className="p-4 border-t border-white/10">
          <button
            onClick={() => setShowModal(true)}
            className="w-full py-3 px-4 bg-primary hover:bg-secondary text-white rounded-xl font-semibold transition-all duration-200 flex items-center justify-center gap-2 shadow-lg shadow-primary/20 active:scale-95 cursor-pointer"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="w-5 h-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 4v16m8-8H4"
              />
            </svg>
            New Session
          </button>
        </div>
      </aside>

      {/* Main Chat Area */}
      <main className="flex-1 flex flex-col relative overflow-hidden">
        {/* Chat Header */}
        <header className="h-16 lg:h-20 glass flex items-center justify-between px-4 lg:px-8 border-b border-white/10 z-30">
          <div className="flex items-center gap-3 lg:gap-4">
            <button
              onClick={() => setShowSidebar(true)}
              className="lg:hidden p-2 -ml-2 hover:bg-white/5 rounded-lg text-slate-400 transition-colors cursor-pointer"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="w-6 h-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4 6h16M4 12h16M4 18h16"
                />
              </svg>
            </button>

            <div className="relative">
              <div className="w-8 h-8 lg:w-10 lg:h-10 rounded-full bg-primary/20 flex items-center justify-center text-primary font-bold text-sm lg:text-base">
                AI
              </div>
              <div className="absolute bottom-0 right-0 w-2.5 h-2.5 lg:w-3 lg:h-3 bg-green-500 border-2 border-[#1e293b] rounded-full" />
            </div>
            <div>
              <h3
                className={`font-bold text-sm lg:text-lg ${currentSession
                  ? "text-slate-100"
                  : "text-slate-400 italic"
                  }`}
              >
                {currentSession?.name || "Select a session"}
              </h3>
              <p className="text-[10px] lg:text-xs text-green-400 flex items-center gap-1">
                <span className="w-1 h-1 lg:w-1.5 lg:h-1.5 bg-green-400 rounded-full animate-pulse" />
                Online
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 lg:gap-3">
            <button className="p-2 hover:bg-white/5 rounded-lg transition-colors text-slate-400 hover:text-white cursor-pointer">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="w-5 h-5 lg:w-6 lg:h-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
            </button>
            <button className="p-2 hover:bg-white/5 rounded-lg transition-colors text-slate-400 hover:text-white cursor-pointer">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="w-5 h-5 lg:w-6 lg:h-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 5v.01M12 12v.01M12 19v.01M12 6a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2zm0 7a1 1 0 110-2 1 1 0 010 2z"
                />
              </svg>
            </button>
          </div>
        </header>

        {/* Messages Container */}
        <div
          id="message-container"
          className="flex-1 overflow-y-auto p-4 lg:p-8 space-y-4 lg:space-y-6 custom-scrollbar pb-32 flex flex-col"
        >
          {messages.length === 0 && !isThinking ? (
            <div className="flex-1 flex items-center justify-center text-slate-500 italic text-center px-4">
              {currentSession
                ? "Mulai obrolan baru..."
                : "Belum ada obrolan yang dipilih. Silakan pilih sesi di sidebar atau buat sesi baru."}
            </div>
          ) : (
            <>
              {messages.map((msg) => (
                <MessageBubble key={msg.id} msg={msg} />
              ))}
              {isThinking && <ThinkingIndicator />}
            </>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <div className="absolute bottom-0 left-0 right-0 p-4 lg:p-8 pt-0 z-20">
          <div className="glass max-w-4xl mx-auto rounded-xl lg:rounded-2xl p-1.5 lg:p-2 flex items-center gap-1 lg:gap-2 shadow-2xl overflow-hidden focus-within:ring-2 ring-primary/30 transition-all">
            <button className="p-2 lg:p-3 hover:bg-white/5 rounded-lg lg:rounded-xl text-slate-400 transition-colors cursor-pointer">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="w-5 h-5 lg:w-6 lg:h-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"
                />
              </svg>
            </button>
            <input
              type="text"
              id="chat-input"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyPress}
              placeholder="Tulis pesan..."
              className="flex-1 bg-transparent border-none outline-none py-2 lg:py-3 px-1 lg:px-2 text-sm lg:text-base text-slate-100 placeholder:text-slate-500"
            />
            <button
              onClick={sendMessage}
              className="bg-primary hover:bg-secondary w-10 h-10 lg:w-12 lg:h-12 rounded-lg lg:rounded-xl flex items-center justify-center text-white transition-all active:scale-90 shadow-lg shadow-primary/30 shrink-0 cursor-pointer"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="w-5 h-5 lg:w-6 lg:h-6 rotate-90"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8"
                />
              </svg>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}

function MessageBubble({ msg }: { msg: Message }) {
  const isUser = msg.from === "user";
  const time = new Date(msg.createdAt).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  if (isUser) {
    return (
      <div className="flex justify-end gap-3 lg:gap-4 group animate-fade-in-up">
        <div className="max-w-[85%] lg:max-w-[70%] space-y-1">
          <div className="bg-primary px-4 py-3 lg:px-6 lg:py-4 rounded-2xl lg:rounded-3xl rounded-tr-none shadow-xl text-white text-sm lg:text-base leading-relaxed">
            {msg.message}
          </div>
          <p className="text-[9px] lg:text-[10px] text-slate-500 text-right opacity-0 group-hover:opacity-100 transition-opacity">
            {time}
          </p>
        </div>
      </div>
    );
  }

  if (!msg.message) return null;

  return (
    <div className="flex justify-start gap-3 lg:gap-4 group animate-fade-in-up">
      <div className="w-8 h-8 lg:w-10 lg:h-10 rounded-full bg-slate-700 flex items-center justify-center shrink-0 shadow-lg translate-y-1 lg:translate-y-2">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="w-5 h-5 lg:w-6 lg:h-6 text-primary"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
          />
        </svg>
      </div>
      <div className="max-w-[85%] lg:max-w-[70%] space-y-1">
        <div className="glass px-4 py-3 lg:px-6 lg:py-4 rounded-2xl lg:rounded-3xl rounded-tl-none shadow-xl border border-white/5 text-sm lg:text-base leading-relaxed">
          {msg.message}
        </div>
        <p className="text-[9px] lg:text-[10px] text-slate-500 opacity-0 group-hover:opacity-100 transition-opacity">
          {time}
        </p>
      </div>
    </div>
  );
}

function ThinkingIndicator() {
  return (
    <div className="flex justify-start gap-4 animate-fade-in-up">
      <div className="w-8 h-8 lg:w-10 lg:h-10 rounded-full bg-slate-700 flex items-center justify-center shrink-0 shadow-lg translate-y-1 lg:translate-y-2">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="w-5 h-5 lg:w-6 lg:h-6 text-primary"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
          />
        </svg>
      </div>
      <div className="glass px-6 py-4 rounded-3xl rounded-tl-none border border-white/5 flex items-center gap-2">
        <span className="w-2 h-2 bg-primary rounded-full animate-bounce [animation-delay:-0.3s]" />
        <span className="w-2 h-2 bg-primary rounded-full animate-bounce [animation-delay:-0.15s]" />
        <span className="w-2 h-2 bg-primary rounded-full animate-bounce" />
      </div>
    </div>
  );
}
