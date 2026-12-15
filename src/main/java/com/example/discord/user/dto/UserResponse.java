package com.example.discord.user.dto;

import com.example.discord.user.AppUser;
import com.example.discord.user.Role;

public record UserResponse(
        Long id,
        String username,
        String email,
        Role role,
        String avatarUrl,
        String avatarDecorationUrl
) {
    public static UserResponse from(AppUser user) {
        return new UserResponse(
                user.getId(),
                user.getUsername(),
                user.getEmail(),
                user.getRole(),
                user.getAvatarUrl(),
                user.getAvatarDecorationUrl()
        );
    }
}
