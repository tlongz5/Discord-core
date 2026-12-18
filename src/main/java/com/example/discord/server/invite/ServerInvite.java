package com.example.discord.server.invite;

import jakarta.persistence.*;

import java.time.Instant;
import java.time.temporal.ChronoUnit;

@Entity
@Table(name = "server_invites", indexes = @Index(columnList = "server_id,creator_id"))
public class ServerInvite {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "server_id", nullable = false, updatable = false)
    private Long serverId;

    @Column(name = "creator_id", nullable = false, updatable = false)
    private Long creatorId;

    @Column(nullable = false, unique = true, updatable = false, length = 64)
    private String codeHash;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @Column(nullable = false, updatable = false)
    private Instant expiresAt;

    public ServerInvite(Long serverId, Long creatorId, String codeHash) {
        this.serverId = serverId;
        this.creatorId = creatorId;
        this.codeHash = codeHash;
        this.createdAt = Instant.now();
        this.expiresAt = createdAt.plus(7, ChronoUnit.DAYS);
    }

    protected ServerInvite() {
    }

    public boolean isExpired() {
        return !Instant.now().isBefore(expiresAt);
    }

    public Long getId() {
        return id;
    }

    public Long getServerId() {
        return serverId;
    }

    public Long getCreatorId() {
        return creatorId;
    }

    public String getCodeHash() {
        return codeHash;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public Instant getExpiresAt() {
        return expiresAt;
    }
}
