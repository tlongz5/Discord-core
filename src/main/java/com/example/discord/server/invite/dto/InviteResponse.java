package com.example.discord.server.invite.dto;

import com.example.discord.server.invite.ServerInvite;

import java.time.Instant;

public record InviteResponse(Long id, Long creatorId, Instant createdAt, Instant expiresAt) {
    public static InviteResponse from(ServerInvite invite) {
        return new InviteResponse(invite.getId(), invite.getCreatorId(), invite.getCreatedAt(), invite.getExpiresAt());
    }
}
