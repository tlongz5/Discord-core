package com.example.discord.server.invite.dto;

import java.time.Instant;

public record InvitePreview(String serverName, Instant expiresAt) {}
