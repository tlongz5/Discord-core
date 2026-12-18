package com.example.discord.channel.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UpdateChannelRequest(@NotBlank @Size(max = 100) String name) {}
