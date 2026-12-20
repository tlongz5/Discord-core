package com.example.discord.server.member.dto;

import java.time.Instant;

public record ServerBanResponse(
        Long serverId,
        Long userId,
        String username,
        String avatarUrl,
        String avatarDecorationUrl,
        Instant bannedAt
) {}
