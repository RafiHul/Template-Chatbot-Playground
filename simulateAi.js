const http = require("http");

function sendAiUpdate(status, message) {
    const data = JSON.stringify({
        phoneNumber: "08123456789",
        from: "bot",
        type: "chat",
        status: status,
        dt: new Date().toISOString(),
        message: message || "...",
    });

    const options = {
        hostname: "127.0.0.1",
        port: 3000,
        path: "/api/chat/ai",
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Content-Length": data.length,
        },
    };

    const req = http.request(options, (res) => {
        let body = "";
        res.on("data", (chunk) => (body += chunk));
        res.on("end", () => {
            console.log(
                `Status ${status} Update sent. Response:`,
                res.statusCode,
                body
            );
        });
    });

    req.on("error", (e) => console.error("Error:", e.message));
    req.write(data);
    req.end();
}

console.log("Simulating AI Lifecycle...");

// 1. Simulate "Proceeding" (Thinking)
setTimeout(() => {
    console.log("Sending PROCEED status...");
    sendAiUpdate("proceed", "Sedang memikirkan jawaban...");
}, 1000);

// 2. Simulate "Send" (Answer arrived)
setTimeout(() => {
    console.log("Sending SEND status (Answer)...");
    sendAiUpdate("send", "Halo! Saya sudah memproses permintaan Anda.");
}, 4000);
