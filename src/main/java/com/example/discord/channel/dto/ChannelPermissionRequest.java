package com.example.discord.channel.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PositiveOrZero;

public record ChannelPermissionRequest(
        @NotNull @PositiveOrZero Long allow,
        @NotNull @PositiveOrZero Long deny
) {}
