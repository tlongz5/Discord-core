package com.example.discord.server.member;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

import java.io.Serializable;
import java.util.Objects;

@Embeddable
public record ServerMemberId(
        @Column(name = "server_id") Long serverId,
        @Column(name = "user_id") Long userId
) implements Serializable {
    public ServerMemberId {
        Objects.requireNonNull(serverId, "serverId");
        Objects.requireNonNull(userId, "userId");
    }
}
