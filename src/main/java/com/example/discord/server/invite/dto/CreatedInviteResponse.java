package com.example.discord.server.invite.dto;

import java.time.Instant;

public record CreatedInviteResponse(Long id, String code, Instant expiresAt) {}
