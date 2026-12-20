package com.example.discord.message.socket;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

@Configuration
@EnableWebSocket
@EnableScheduling
public class MessageSocketConfig implements WebSocketConfigurer {
    private final MessageSocketHandler handler;
    private final String[] allowedOriginPatterns;

    public MessageSocketConfig(MessageSocketHandler handler,
                               @Value("${chat.allowed-origins:${app.frontend-origins:}}") List<String> allowedOrigins) {
        this.handler = handler;
        Set<String> patterns = new LinkedHashSet<>();
        for (String origin : allowedOrigins) {
            if (origin != null && !origin.isBlank()) {
                patterns.add(origin.strip());
            }
        }
        patterns.add("file://*");
        patterns.add("app://*");
        patterns.add("http://localhost:*");
        patterns.add("http://127.0.0.1:*");
        this.allowedOriginPatterns = new ArrayList<>(patterns).toArray(String[]::new);
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(handler, "/ws/messages").setAllowedOriginPatterns(allowedOriginPatterns);
    }
}
