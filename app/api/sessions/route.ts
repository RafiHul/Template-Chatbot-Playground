import { NextResponse } from "next/server";
import { getAllSessions, getSession, createSession } from "@/lib/store";

// GET /api/sessions — list all sessions
export async function GET() {
    const sessions = getAllSessions();
    return NextResponse.json(sessions);
}

// POST /api/sessions — create a new session
export async function POST(request: Request) {
    const body = await request.json();
    const { name, phone } = body;

    if (!name || !phone) {
        return NextResponse.json(
            { message: "Name and Phone are required" },
            { status: 400 }
        );
    }

    const sessionId = `${phone}@id`;

    // Check if session already exists
    const existing = getSession(sessionId);
    if (existing) {
        return NextResponse.json(existing);
    }

    const newSession = createSession({ id: sessionId, name, phone });
    return NextResponse.json(newSession);
}
