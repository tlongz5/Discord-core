import { MessageResponse } from "../../shared/contracts";

export type SocketStatus = "connecting" | "connected" | "disconnected" | "forbidden";

export interface ChatSocketHandlers {
  onStatus: (status: SocketStatus, reason?: string) => void;
  onHistory: (messages: MessageResponse[], isOlderPage: boolean) => void;
  onCreated: (message: MessageResponse) => void;
  onUpdated: (message: MessageResponse) => void;
  onDeleted: (messageId: number) => void;
  onError: (code: number, message: string) => void;
}

export interface ChatConnection {
  loadOlder: (beforeId: number, limit?: number) => void;
  send: (content: string, attachmentUrl: string | null) => void;
  edit: (messageId: number, content: string) => void;
  remove: (messageId: number) => void;
  close: () => void;
}

export function connectRealChat(
  wsUrl: string,
  channelId: number,
  token: string,
  handlers: ChatSocketHandlers
): ChatConnection {
  let ws: WebSocket | null = null;
  let manuallyClosed = false;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let pendingOlder = false;
  let attempts = 0;

  const sendRaw = (payload: Record<string, unknown>) => {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
    }
  };

  const openSocket = () => {
    if (manuallyClosed) return;
    handlers.onStatus("connecting");
    try {
      ws = new WebSocket(wsUrl);
    } catch {
      handlers.onStatus("disconnected", "Invalid WebSocket URL");
      return;
    }

    ws.onopen = () => {
      attempts = 0;
      sendRaw({ type: "CONNECT", channelId, token });
    };

    ws.onmessage = (event) => {
      try {
        const frame = JSON.parse(String(event.data)) as { type: string; data: any };
        switch (frame.type) {
          case "CONNECTED":
            handlers.onStatus("connected");
            pendingOlder = false;
            sendRaw({ type: "HISTORY", limit: 50 });
            break;
          case "HISTORY":
            handlers.onHistory(frame.data as MessageResponse[], pendingOlder);
            pendingOlder = false;
            break;
          case "MESSAGE_CREATED":
            handlers.onCreated(frame.data as MessageResponse);
            break;
          case "MESSAGE_UPDATED":
            handlers.onUpdated(frame.data as MessageResponse);
            break;
          case "MESSAGE_DELETED":
            handlers.onDeleted(Number(frame.data.messageId));
            break;
          case "ERROR":
            handlers.onError(Number(frame.data?.code ?? 400), String(frame.data?.message ?? "Error"));
            break;
        }
      } catch {
        // Ignore malformed frame
      }
    };

    ws.onclose = (ev) => {
      if (manuallyClosed) return;
      if (ev.code === 1008) {
        handlers.onStatus("forbidden");
        return;
      }
      handlers.onStatus("disconnected");
      const delay = Math.min(8000, 1000 * Math.pow(2, attempts++));
      reconnectTimer = setTimeout(openSocket, delay);
    };

    ws.onerror = () => {
      // onclose handles reconnect
    };
  };

  openSocket();

  return {
    loadOlder(beforeId: number, limit = 50) {
      pendingOlder = true;
      sendRaw({ type: "HISTORY", before: beforeId, limit });
    },
    send(content: string, attachmentUrl: string | null) {
      sendRaw({ type: "SEND", content, attachmentUrl });
    },
    edit(messageId: number, content: string) {
      sendRaw({ type: "EDIT", messageId, content });
    },
    remove(messageId: number) {
      sendRaw({ type: "DELETE", messageId });
    },
    close() {
      manuallyClosed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (ws) {
        ws.onclose = null;
        ws.close();
      }
    },
  };
}
