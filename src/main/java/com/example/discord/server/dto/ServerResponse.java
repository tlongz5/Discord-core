package com.example.discord.server.dto;

import com.example.discord.server.Server;

import java.time.Instant;

public record ServerResponse(
        Long id,
        String name,
        String iconUrl,
        Long ownerId,
        Instant createdAt
) {
    public static ServerResponse from(Server server) {
        return new ServerResponse(
                server.getId(),
                server.getName(),
                server.getIconUrl(),
                server.getOwnerId(),
                server.getCreatedAt()
        );
    }
}
