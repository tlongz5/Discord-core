package com.example.discord.user;

import com.example.discord.shared.piko.PikoManifest;
import com.example.discord.user.dto.UpdateAvatarRequest;
import com.example.discord.user.dto.UserResponse;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class UserService {
    private final UserRepo users;
    private final PikoManifest pikoManifest;

    public UserService(UserRepo users, PikoManifest pikoManifest) {
        this.users = users;
        this.pikoManifest = pikoManifest;
    }

    @Transactional(readOnly = true)
    public UserResponse getProfile(String username) {
        return UserResponse.from(requireUser(username));
    }

    @Transactional
    public UserResponse updateAvatar(String username, UpdateAvatarRequest request) {
        AppUser user = requireUser(username);
        if (request.hasAvatarUrl()) {
            String avatarUrl = request.getAvatarUrl();
            if (!pikoManifest.isValidAvatarOrUrl(avatarUrl)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid avatarUrl");
            }
            user.setAvatarUrl(avatarUrl);
        }
        if (request.hasAvatarDecorationUrl()) {
            String decorationUrl = request.getAvatarDecorationUrl();
            if (!pikoManifest.isValidDecorationOrUrl(decorationUrl)) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid avatarDecorationUrl");
            }
            user.setAvatarDecorationUrl(decorationUrl);
        }
        return UserResponse.from(user);
    }

    private AppUser requireUser(String username) {
        return users.findByUsername(username)
                .orElseThrow(() -> new UsernameNotFoundException("User not found"));
    }
}
