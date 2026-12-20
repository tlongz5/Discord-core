package com.example.discord.server.member;

import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "server_bans")
public class ServerBan {
    @EmbeddedId
    private ServerMemberId id;

    private Instant bannedAt;

    protected ServerBan() {}

    public ServerBan(ServerMemberId id) {
        this.id = id;
        this.bannedAt = Instant.now();
    }

    public ServerMemberId getId() {
        return id;
    }

    public Instant getBannedAt() {
        return bannedAt;
    }
}
