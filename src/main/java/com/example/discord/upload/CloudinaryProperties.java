package com.example.discord.upload;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("cloudinary")
public record CloudinaryProperties(
        String cloudName,
        String apiKey,
        String apiSecret
) {
    public CloudinaryProperties {
        cloudName = cloudName == null ? "" : cloudName.strip();
        apiKey = apiKey == null ? "" : apiKey.strip();
        apiSecret = apiSecret == null ? "" : apiSecret.strip();
    }

    public boolean isConfigured() {
        return !cloudName.isBlank() && !apiKey.isBlank() && !apiSecret.isBlank();
    }
}
