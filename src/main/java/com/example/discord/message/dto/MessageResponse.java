package com.example.discord.message.dto;

import com.example.discord.message.Message;

import java.time.Instant;

public record MessageResponse(Long id, Long channelId, Long authorId, String username, String avatarUrl,
                              String content, Instant createdAt, Instant editedAt) {
    public static MessageResponse from(Message message) {
        return new MessageResponse(message.getId(), message.getChannel().getId(), message.getAuthor().getId(),
                message.getAuthor().getUsername(), message.getAuthor().getAvatarUrl(),
                message.getContent(), message.getCreatedAt(), message.getEditedAt());
    }
}
