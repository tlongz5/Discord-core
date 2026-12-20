package com.example.discord.message.dto;

import jakarta.validation.constraints.Size;

public record MessageRequest(
        @Size(max = 2000) String content,
        @Size(max = 2048) String attachmentUrl
) {
    public MessageRequest(String content) {
        this(content, null);
    }
}
