package com.example.discord.message.socket;

import com.example.discord.message.MessageService;
import com.example.discord.server.exception.ServerAccessDeniedException;
import com.example.discord.server.exception.ServerNotFoundException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.ConcurrentWebSocketSessionDecorator;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Component
class ChatSessions {
    private static final Logger log = LoggerFactory.getLogger(ChatSessions.class);
    private final Map<String, Client> clients = new ConcurrentHashMap<>();
    private final MessageService messages;
    private final ObjectMapper json;

    ChatSessions(MessageService messages, ObjectMapper json) {
        this.messages = messages;
        this.json = json;
    }

    record Subscription(String username, long channelId, Instant expiresAt) {}

    static class Client {
        private final WebSocketSession socket;
        private final Instant connectBy = Instant.now().plusSeconds(10);
        private volatile Subscription subscription;

        Client(WebSocketSession socket) {
            this.socket = new ConcurrentWebSocketSessionDecorator(socket, 5000, 2 * 1024 * 1024);
        }

        Subscription subscription() {
            return subscription;
        }

        boolean expired() {
            Subscription current = subscription;
            return !Instant.now().isBefore(current == null ? connectBy : current.expiresAt());
        }
    }

    void open(WebSocketSession socket) {
        clients.put(socket.getId(), new Client(socket));
    }

    Client get(WebSocketSession socket) {
        return clients.get(socket.getId());
    }

    void remove(WebSocketSession socket) {
        clients.remove(socket.getId());
    }

    void subscribe(Client client, Subscription subscription) {
        messages.requireView(subscription.username(), subscription.channelId());
        reply(client, "CONNECTED", Map.of("channelId", subscription.channelId()));
        client.subscription = subscription;
    }

    @Scheduled(fixedDelay = 1000)
    void expire() {
        for (Client client : clients.values()) {
            if (client.expired()) {
                close(client, CloseStatus.POLICY_VIOLATION);
            }
        }
    }

    void reply(Client client, String type, Object data) {
        send(client, event(type, data));
    }

    void broadcast(long channelId, String type, Object data) {
        TextMessage event = event(type, data);
        for (Client client : clients.values()) {
            Subscription subscription = client.subscription();
            if (subscription == null || subscription.channelId() != channelId) {
                continue;
            }
            try {
                // A role or category override may have changed since CONNECT.
                messages.requireView(subscription.username(), channelId);
                send(client, event);
            } catch (ServerAccessDeniedException | ServerNotFoundException | UsernameNotFoundException
                     | ResponseStatusException denied) {
                close(client, CloseStatus.POLICY_VIOLATION);
            } catch (RuntimeException failure) {
                log.error("Cannot verify chat access for session {}", client.socket.getId(), failure);
                close(client, CloseStatus.SERVER_ERROR);
            }
        }
    }

    private TextMessage event(String type, Object data) {
        return new TextMessage(json.writeValueAsString(Map.of("type", type, "data", data)));
    }

    private void send(Client client, TextMessage event) {
        if (client.expired()) {
            close(client, CloseStatus.POLICY_VIOLATION);
            return;
        }
        try {
            client.socket.sendMessage(event);
        } catch (IOException | RuntimeException failure) {
            close(client, CloseStatus.SERVER_ERROR);
        }
    }

    void close(Client client, CloseStatus status) {
        remove(client.socket);
        try {
            client.socket.close(status);
        } catch (IOException | IllegalStateException ignored) {
            // The transport may already have closed.
        }
    }
}
