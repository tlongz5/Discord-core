package com.example.discord.channel.dto;

import com.example.discord.channel.ChannelType;
import jakarta.validation.constraints.*;

public record CreateChannelRequest(
        @NotBlank @Size(max = 100) String name,
        @NotNull ChannelType type,
        @Positive Long parentId
) {}
