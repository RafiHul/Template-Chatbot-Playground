// Socket.IO server singleton — shared across API routes
import { Server as SocketIOServer } from "socket.io";

// Declare global variable to persist across module reloads/compilation
declare global {
    var io: SocketIOServer | undefined;
}

export function getIO(): SocketIOServer | null {
    if (!global.io) {
        console.log("[lib/socket] getIO found null global.io");
    } else {
        console.log("[lib/socket] getIO found active socket instance");
    }
    return global.io || null;
}

export function setIO(server: SocketIOServer) {
    console.log("[lib/socket] setIO called with server instance");
    global.io = server;
}
