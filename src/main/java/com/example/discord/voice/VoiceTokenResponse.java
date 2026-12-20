package com.example.discord.voice;

public record VoiceTokenResponse(
        String token,
        String serverUrl,
        String roomName,
        boolean canSpeak
) {}
