import { mockEngine } from "../../core/mockEngine";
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

export function connectMockChat(
  channelId: number,
  token: string,
  handlers: ChatSocketHandlers
): ChatConnection {
  let closed = false;
  const timer = setTimeout(() => {
    if (closed) return;
    try {
      const history = mockEngine.getHistory(token, channelId, undefined, 50);
      handlers.onStatus("connected");
      handlers.onHistory(history, false);
    } catch (err) {
      handlers.onStatus("forbidden", err instanceof Error ? err.message : "Không có quyền xem kênh");
    }
  }, 60);

  return {
    loadOlder(beforeId: number, limit = 50) {
      try {
        handlers.onHistory(mockEngine.getHistory(token, channelId, beforeId, limit), true);
      } catch (err) {
        handlers.onError(403, err instanceof Error ? err.message : "Không tải được lịch sử");
      }
    },
    send(content: string, attachmentUrl: string | null) {
      try {
        handlers.onCreated(mockEngine.sendMessage(token, channelId, content, attachmentUrl));
      } catch (err) {
        handlers.onError(403, err instanceof Error ? err.message : "Không gửi được tin nhắn");
      }
    },
    edit(messageId: number, content: string) {
      try {
        handlers.onUpdated(mockEngine.editMessage(token, channelId, messageId, content));
      } catch (err) {
        handlers.onError(403, err instanceof Error ? err.message : "Không sửa được tin nhắn");
      }
    },
    remove(messageId: number) {
      try {
        mockEngine.deleteMessage(token, channelId, messageId);
        handlers.onDeleted(messageId);
      } catch (err) {
        handlers.onError(403, err instanceof Error ? err.message : "Không xóa được tin nhắn");
      }
    },
    close() {
      closed = true;
      clearTimeout(timer);
    },
  };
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
      handlers.onStatus("disconnected", "URL WebSocket không hợp lệ");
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
            handlers.onError(Number(frame.data?.code ?? 400), String(frame.data?.message ?? "Lỗi WebSocket"));
            break;
        }
      } catch {
        // Ignore malformed frame
      }
    };

    ws.onclose = (ev) => {
      if (manuallyClosed) return;
      if (ev.code === 1008) {
        handlers.onStatus("forbidden", "Phiên hết hạn hoặc bạn đã mất quyền xem kênh (mã đóng 1008).");
        return;
      }
      handlers.onStatus("disconnected", "Mất kết nối WebSocket, đang thử kết nối lại...");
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
