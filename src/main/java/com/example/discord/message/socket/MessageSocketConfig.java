package com.example.discord.message.socket;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

@Configuration
@EnableWebSocket
@EnableScheduling
public class MessageSocketConfig implements WebSocketConfigurer {
    private final MessageSocketHandler handler;
    private final String[] allowedOrigins;

    public MessageSocketConfig(MessageSocketHandler handler,
                               @Value("${chat.allowed-origins:${app.frontend-origins:}}") String[] allowedOrigins) {
        this.handler = handler;
        this.allowedOrigins = allowedOrigins;
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(handler, "/ws/messages").setAllowedOrigins(allowedOrigins);
    }
}
