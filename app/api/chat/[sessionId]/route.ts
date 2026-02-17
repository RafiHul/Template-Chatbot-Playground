import { NextResponse } from "next/server";
import {
    getMessagesBySession,
    createMessage,
    deleteMessage,
} from "@/lib/store";
import { getIO } from "@/lib/socket";

// GET /api/chat/[sessionId] — get messages for a session
export async function GET(
    request: Request,
    { params }: { params: Promise<{ sessionId: string }> }
) {
    const { sessionId } = await params;

    if (!sessionId) {
        return NextResponse.json(
            { message: "Session ID is required" },
            { status: 400 }
        );
    }

    const messages = getMessagesBySession(sessionId);
    return NextResponse.json(messages);
}

// POST /api/chat/[sessionId] — create a message + forward to AI
export async function POST(
    request: Request,
    { params }: { params: Promise<{ sessionId: string }> }
) {
    const { sessionId } = await params;
    const body = await request.json();
    const { text, from } = body;

    if (!sessionId || !text || !from) {
        return NextResponse.json(
            { message: "SessionId, Text, and From are required" },
            { status: 400 }
        );
    }

    const io = getIO();
    const phone = sessionId.replace("@id", "");

    try {
        // Save User Message
        const newMessage = createMessage({
            message: text,
            from: from,
            status: "send",
            session: sessionId,
            phoneNumber: phone,
            type: "chat",
            dt: new Date().toISOString(),
        });

        const responseMessages = [newMessage];

        // Broadcast user message to the room
        console.log(`ini io socket ${io}`)
        if (io) {
            io.to(sessionId).emit("message", newMessage);
        }

        // Forward to External AI Server if it's from user
        if (from === "user") {
            const serverUrl =
                process.env.SERVER_URL || "http://localhost:5678/webhook-test";

            const payload = {
                phoneNumber: phone,
                from: "user",
                type: "chat",
                status: "proceed",
                dt: new Date().toISOString(),
                message: text,
            };

            try {
                const finalUrl = `${serverUrl}/chat/ai`;
                console.log(`[AI Forward] Sending message to: ${finalUrl}`);

                const response = await fetch(finalUrl, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload),
                });

                console.log(`[AI Forward] SUCCESS - Status: ${response.status}`);

                const responseData = await response.json();
                console.log(
                    `[AI Forward] Response Body:`,
                    JSON.stringify(responseData, null, 2)
                );

                if (!response.ok) {
                    throw new Error(
                        responseData.message ||
                        responseData.error ||
                        `AI Server Error: ${response.status} ${response.statusText}`
                    );
                }

                // Handle if response data is an array (n8n style)
                const aiResponseData = Array.isArray(responseData)
                    ? responseData[0]
                    : responseData;

                if (aiResponseData && aiResponseData.status === "proceed") {
                    // Map 'bot' to 'ai' to satisfy model constraint
                    const aiFrom =
                        aiResponseData.from === "bot"
                            ? "ai"
                            : aiResponseData.from || "ai";

                    const proceedMsg = createMessage({
                        message: aiResponseData.message || "...",
                        from: aiFrom,
                        status: "proceed",
                        session: sessionId,
                        phoneNumber: phone,
                        type: aiResponseData.type || "chat",
                        dt: aiResponseData.dt || new Date().toISOString(),
                    });

                    responseMessages.push(proceedMsg);

                    // Broadcast the proceed/thinking state
                    if (io) {
                        io.to(sessionId).emit("message", proceedMsg);
                    }
                }
            } catch (postErr: unknown) {
                const errMessage =
                    postErr instanceof Error ? postErr.message : "Unknown error";
                console.error(`[AI Forward] FAILED - Message: ${errMessage}`);

                // Delete the user message since AI failed
                deleteMessage(newMessage.id);
                console.log(
                    `[AI Forward] Rolled back user message (ID: ${newMessage.id}) due to AI failure.`
                );

                // Notify frontend to remove the message bubble via socket
                if (io) {
                    io.to(sessionId).emit("message_error", {
                        id: newMessage.id,
                        error: "AI Server Error: Gagal terhubung ke AI.",
                    });
                }

                return NextResponse.json(
                    {
                        message: "Failed to contact AI server",
                        error: errMessage,
                        messageId: newMessage.id,
                    },
                    { status: 500 }
                );
            }
        }

        return NextResponse.json(responseMessages);
    } catch (err: unknown) {
        const errMessage = err instanceof Error ? err.message : "Unknown error";
        return NextResponse.json({ message: errMessage }, { status: 500 });
    }
}
