// In-memory data store (replaces Sails Waterline ORM with sails-disk)

export interface Session {
    id: string;
    name: string;
    phone: string;
    createdAt: string;
    updatedAt: string;
}

export interface Message {
    id: string;
    phoneNumber: string;
    from: "user" | "ai";
    type: string;
    status: "send" | "proceed" | "failed";
    dt: string;
    message: string;
    session: string;
    createdAt: string;
    updatedAt: string;
}

let messageCounter = 0;

function generateId(): string {
    messageCounter++;
    return `${Date.now()}-${messageCounter}`;
}

// In-memory stores
const sessions = new Map<string, Session>();
const messages = new Map<string, Message>();

// Session operations
export function getAllSessions(): Session[] {
    return Array.from(sessions.values()).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
}

export function getSession(id: string): Session | undefined {
    return sessions.get(id);
}

export function createSession(data: {
    id: string;
    name: string;
    phone: string;
}): Session {
    const now = new Date().toISOString();
    const session: Session = {
        ...data,
        createdAt: now,
        updatedAt: now,
    };
    sessions.set(data.id, session);
    return session;
}

// Message operations
export function getMessagesBySession(sessionId: string): Message[] {
    return Array.from(messages.values())
        .filter((m) => m.session === sessionId)
        .sort(
            (a, b) =>
                new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
        );
}

export function createMessage(
    data: Omit<Message, "id" | "createdAt" | "updatedAt">
): Message {
    const id = generateId();
    const now = new Date().toISOString();
    const message: Message = {
        ...data,
        id,
        createdAt: now,
        updatedAt: now,
    };
    messages.set(id, message);
    return message;
}

export function updateMessage(
    id: string,
    data: Partial<Message>
): Message | undefined {
    const existing = messages.get(id);
    if (!existing) return undefined;
    const updated: Message = {
        ...existing,
        ...data,
        id: existing.id,
        createdAt: existing.createdAt,
        updatedAt: new Date().toISOString(),
    };
    messages.set(id, updated);
    return updated;
}

export function deleteMessage(id: string): boolean {
    return messages.delete(id);
}

export function findLatestProceedMessage(
    sessionId: string
): Message | undefined {
    const sessionMessages = Array.from(messages.values())
        .filter((m) => m.session === sessionId && m.status === "proceed")
        .sort(
            (a, b) =>
                new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );

    console.log("[findLatestProceedMessage] Session Messages:", sessionMessages);
    console.log("[findLatestProceedMessage] Session Messagessssssssssss", messages);
    return sessionMessages[0];
}
