# Chatbot Playground - API & Real-time Integration Documentation

This document outlines how to integrate an external AI service with this chat system.

## 1. Visual Flow

```mermaid
sequenceDiagram
    participant User as 👤 User (Browser)
    participant App as 🚀 Sails.js App
    participant AI as 🧠 AI Server

    User->>App: 1. Send Message (POST /api/chat/:sessionId)
    App->>App: 2. Save User Message & Broadcast via Socket
    App->>AI: 3. Forward Message (POST /chat/ai)
    AI-->>App: 4. Acknowledgment (status: "proceed")
    App->>App: 5. Save Placeholder & Show "Thinking" in UI
    Note over AI: AI generates response...
    AI->>App: 6. Final Answer (POST /api/chat/ai, status: "send")
    App->>App: 7. Update Placeholder & Replace Thinking Indicator
    App-->>User: 8. Real-time Update via Socket
```

## 2. System Overview

The system uses a combination of **REST API** for data persistence and **WebSockets (Sails Sockets)** for real-time delivery.

### Workflow:
1.  **User Sends Message**: Frontend sends a POST request to `/api/chat/:sessionId`.
2.  **Forwarding**: Backend saves the message and forwards it to the **AI Server** (`SERVER_URL` in `.env`).
3.  **Acknowledgment (Thinking State)**: The AI Server should respond to the POST request with `status: "proceed"`. The app then saves this as a placeholder AI message and broadcasts it. The UI shows a thinking indicator.
4.  **AI Generates & Callback**: The AI server generates the response and sends a POST request to this system's `/api/chat/ai` endpoint.
5.  **State Transition**: The system finds the latest `proceed` message for that session and **updates** it with the new text and `status: "send"`. The UI instantly replaces the thinking indicator with the real message.
6.  **Auto-Session**: If the AI sends a message for a new number, the system automatically creates a session for it.

---

## 3. Data Model (Message)

The `Message` model is designed to match the AI communication payload:

| Field | Type | Description |
| :--- | :--- | :--- |
| `phoneNumber` | String | User's phone ID. |
| `from` | String | `user`, `ai`, or `bot`. |
| `type` | String | e.g. `suggestion`. |
| `status` | String | `send`, `proceed`, or `failed`. |
| `dt` | String | Datetime ISO string. |
| `message` | String | The actual message content. |

---

## 4. API Endpoints for AI Integration

### **A. Receive AI Message**
The AI server should call this when it has a response or wants to update the status.

**Note on Auto-Session Creation:**
If the `phoneNumber` specified in the payload does not have an active session, the system will **automatically create** a new session for it. This ensures that incoming messages from the AI are always captured, even if the user hasn't initiated a chat in the current app instance.

*   **URL**: `POST /api/chat/ai`
*   **Content-Type**: `application/json`
*   **Body Structure**:
    ```json
    {
      "phoneNumber": "08123456789",
      "from": "bot",
      "type": "chat",
      "status": "send", 
      "message": "Halo! Ini respon dari AI.",
      "dt": "2026-02-13T13:00:00Z"
    }
    ```

---

## 5. WebSocket Integration (Sails.io)

### **Events**
-   **On Message**: Received by client when any message is broadcasted.
    -   `io.socket.on('message', (payload) => { ... })`
    -   Payload will contain the new `Message` model structure.
