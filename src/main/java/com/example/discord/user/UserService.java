package com.example.discord.user;

import com.example.discord.user.dto.UpdateAvatarRequest;
import com.example.discord.user.dto.UserResponse;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserService {
    private final UserRepo users;

    public UserService(UserRepo users) {
        this.users = users;
    }

    @Transactional(readOnly = true)
    public UserResponse getProfile(String username) {
        return UserResponse.from(requireUser(username));
    }

    @Transactional
    public UserResponse updateAvatar(String username, UpdateAvatarRequest request) {
        AppUser user = requireUser(username);
        if (request.hasAvatarUrl()) {
            user.setAvatarUrl(request.getAvatarUrl());
        }
        if (request.hasAvatarDecorationUrl()) {
            user.setAvatarDecorationUrl(request.getAvatarDecorationUrl());
        }
        return UserResponse.from(user);
    }

    private AppUser requireUser(String username) {
        return users.findByUsername(username)
                .orElseThrow(() -> new UsernameNotFoundException("User not found"));
    }
}
