package com.example.discord.channel;

import com.example.discord.channel.dto.ChannelPermissionRequest;
import com.example.discord.channel.dto.ChannelPermissionResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/channels/{id}/permissions")
public class ChannelPermissionController {
    private final ChannelPermissionService permissions;

    public ChannelPermissionController(ChannelPermissionService permissions) {
        this.permissions = permissions;
    }

    @GetMapping
    public List<ChannelPermissionResponse> list(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) {
        return permissions.list(jwt.getSubject(), id);
    }

    @PutMapping("/{roleId}")
    public ChannelPermissionResponse put(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id,
                                         @PathVariable Long roleId, @Valid @RequestBody ChannelPermissionRequest request) {
        return permissions.put(jwt.getSubject(), id, roleId, request);
    }

    @DeleteMapping("/{roleId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void remove(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id, @PathVariable Long roleId) {
        permissions.remove(jwt.getSubject(), id, roleId);
    }
}
