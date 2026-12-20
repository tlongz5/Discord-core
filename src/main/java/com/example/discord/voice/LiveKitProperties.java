package com.example.discord.voice;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("livekit")
public record LiveKitProperties(
        String url,
        String apiKey,
        String apiSecret
) {
    private static final String DEFAULT_URL = "ws://localhost:7880";
    private static final String DEFAULT_KEY = "devkey";
    private static final String DEFAULT_SECRET = "dev-livekit-secret-change-me-32chars!";

    public LiveKitProperties {
        url = (url == null || url.isBlank()) ? DEFAULT_URL : url.strip();
        apiKey = (apiKey == null || apiKey.isBlank()) ? DEFAULT_KEY : apiKey.strip();
        apiSecret = (apiSecret == null || apiSecret.isBlank()) ? DEFAULT_SECRET : apiSecret.strip();
    }
}
