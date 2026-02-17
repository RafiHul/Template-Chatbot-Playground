import { NextResponse } from "next/server";
import {
    createMessage,
    updateMessage,
    findLatestProceedMessage,
    getSession,
    createSession,
} from "@/lib/store";
import { getIO } from "@/lib/socket";

// POST /api/chat/ai — receive AI callback
export async function POST(request: Request) {
    const body = await request.json();
    const { phoneNumber, from, type, status, dt, message } = body;

    if (!phoneNumber || !message) {
        return NextResponse.json(
            { message: "phoneNumber and message are required" },
            { status: 400 }
        );
    }

    const sessionId = `${phoneNumber}@id`;

    // Auto-create session if missing
    if (!getSession(sessionId)) {
        createSession({
            id: sessionId,
            name: phoneNumber.toString(),
            phone: phoneNumber,
        });
        console.log(`[AI Callback] Auto-created session: ${sessionId}`);
    }

    const io = getIO();

    try {
        // Map 'bot' to 'ai'
        const finalFrom = from === "bot" ? "ai" : from || "ai";

        // Look for an existing 'proceed' message to update
        const existingProceed = findLatestProceedMessage(sessionId);

        console.log("[AI Callback] Existing proceed message:", existingProceed);

        let resultMessage;

        // If ai not respond with message (empty)
        if (!message.trim() && existingProceed) {
            resultMessage = updateMessage(existingProceed.id, {
                message: "",
                status: status || "send",
                from: finalFrom,
                type: type || "chat",
                dt: dt || new Date().toISOString(),
            });
        } else if (existingProceed) {
            // Update the existing placeholder
            resultMessage = updateMessage(existingProceed.id, {
                message: message,
                status: status || "send",
                from: finalFrom,
                type: type || "chat",
                dt: dt || new Date().toISOString(),
            });
        } else {
            // Create a new message if no placeholder found
            resultMessage = createMessage({
                message: message,
                from: finalFrom,
                status: status || "send",
                session: sessionId,
                phoneNumber: phoneNumber,
                type: type || "chat",
                dt: dt || new Date().toISOString(),
            });
        }

        // Broadcast the final message (this will replace/remove thinking indicator)
        if (io) {
            io.to(sessionId).emit("message", resultMessage);
        }

        return NextResponse.json(resultMessage);
    } catch (err: unknown) {
        const errMessage = err instanceof Error ? err.message : "Unknown error";
        return NextResponse.json({ message: errMessage }, { status: 500 });
    }
}
