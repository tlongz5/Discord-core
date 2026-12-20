package com.example.discord.message.socket;

import com.example.discord.message.MessageService;
import com.example.discord.message.dto.MessageRequest;
import com.example.discord.message.socket.ChatSessions.Client;
import com.example.discord.message.socket.ChatSessions.Subscription;
import com.example.discord.server.exception.ServerAccessDeniedException;
import com.example.discord.server.exception.ServerNotFoundException;
import jakarta.validation.ConstraintViolationException;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.TextWebSocketHandler;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.ObjectMapper;

import java.time.Instant;
import java.util.Map;

@Component
public class MessageSocketHandler extends TextWebSocketHandler {
    private final ObjectMapper json;
    private final JwtDecoder decoder;
    private final MessageService messages;
    private final ChatSessions sessions;

    MessageSocketHandler(ObjectMapper json, JwtDecoder decoder, MessageService messages, ChatSessions sessions) {
        this.json = json;
        this.decoder = decoder;
        this.messages = messages;
        this.sessions = sessions;
    }

    private record Command(String type, String token, Long channelId, Long messageId,
                           String content, String attachmentUrl, Long before, Integer limit) {
        long requiredMessageId() {
            if (messageId == null || messageId <= 0) {
                throw new IllegalArgumentException();
            }
            return messageId;
        }
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession socket) {
        socket.setTextMessageSizeLimit(16 * 1024);
        sessions.open(socket);
    }

    @Override
    protected void handleTextMessage(WebSocketSession socket, TextMessage frame) {
        Client client = sessions.get(socket);
        if (client == null) {
            return;
        }
        if (client.expired()) {
            sessions.close(client, CloseStatus.POLICY_VIOLATION);
            return;
        }
        try {
            Command command = json.readValue(frame.getPayload(), Command.class);
            if (command == null || command.type() == null) {
                throw new IllegalArgumentException();
            }
            if (client.subscription() == null) {
                connect(client, command);
            } else {
                dispatch(client, command);
            }
        } catch (JwtException | UsernameNotFoundException ex) {
            error(client, 401, "Authentication required");
        } catch (ServerAccessDeniedException ex) {
            error(client, 403, "Access denied");
        } catch (ServerNotFoundException ex) {
            error(client, 404, "Server not found");
        } catch (ResponseStatusException ex) {
            error(client, ex.getStatusCode().value(), ex.getReason());
        } catch (ConstraintViolationException | JacksonException | IllegalArgumentException ex) {
            error(client, 400, "Invalid command or message content");
        }
    }

    private void connect(Client client, Command command) {
        if (!"CONNECT".equals(command.type()) || command.token() == null || command.token().isBlank()) {
            throw new JwtException("Missing credentials");
        }
        if (command.channelId() == null || command.channelId() <= 0) {
            throw new IllegalArgumentException();
        }
        Jwt jwt = decoder.decode(command.token());
        if (jwt.getSubject() == null || jwt.getSubject().isBlank()
                || jwt.getExpiresAt() == null || !jwt.getExpiresAt().isAfter(Instant.now())) {
            throw new JwtException("Invalid subject or expiry");
        }
        sessions.subscribe(client, new Subscription(jwt.getSubject(), command.channelId(), jwt.getExpiresAt()));
    }

    private void dispatch(Client client, Command command) {
        Subscription subscription = client.subscription();
        String user = subscription.username();
        long channel = subscription.channelId();
        if (command.token() != null || command.channelId() != null) {
            throw new IllegalArgumentException();
        }

        // The transactional service returns after commit. Only then notify other clients.
        switch (command.type()) {
            case "HISTORY" -> sessions.reply(client, "HISTORY", messages.history(user, channel, command.before(),
                    command.limit() == null ? 50 : command.limit()));
            case "GET" -> sessions.reply(client, "MESSAGE", messages.get(user, channel, command.requiredMessageId()));
            case "SEND" -> sessions.broadcast(channel, "MESSAGE_CREATED",
                    messages.send(user, channel, new MessageRequest(command.content(), command.attachmentUrl())));
            case "EDIT" -> sessions.broadcast(channel, "MESSAGE_UPDATED",
                    messages.edit(user, channel, command.requiredMessageId(), new MessageRequest(command.content(), null)));
            case "DELETE" -> {
                long id = command.requiredMessageId();
                messages.delete(user, channel, id);
                sessions.broadcast(channel, "MESSAGE_DELETED", Map.of("channelId", channel, "messageId", id));
            }
            default -> throw new IllegalArgumentException();
        }
    }

    private void error(Client client, int code, String detail) {
        sessions.reply(client, "ERROR", Map.of("code", code, "message", detail == null ? "Request failed" : detail));
        if (client.subscription() == null || code == 401) {
            sessions.close(client, CloseStatus.POLICY_VIOLATION);
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession socket, CloseStatus status) {
        sessions.remove(socket);
    }
}
