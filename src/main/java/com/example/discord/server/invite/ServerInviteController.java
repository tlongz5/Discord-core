package com.example.discord.server.invite;

import com.example.discord.server.dto.ServerResponse;
import com.example.discord.server.invite.dto.CreatedInviteResponse;
import com.example.discord.server.invite.dto.InvitePreview;
import com.example.discord.server.invite.dto.InviteResponse;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
public class ServerInviteController {
    private final ServerInviteService invites;

    public ServerInviteController(ServerInviteService invites) {
        this.invites = invites;
    }

    @PostMapping("/servers/{serverId}/invites")
    @ResponseStatus(HttpStatus.CREATED)
    public CreatedInviteResponse create(@AuthenticationPrincipal Jwt jwt, @PathVariable Long serverId) {
        return invites.create(jwt.getSubject(), serverId);
    }

    @GetMapping("/servers/{serverId}/invites")
    public List<InviteResponse> list(@AuthenticationPrincipal Jwt jwt, @PathVariable Long serverId) {
        return invites.list(jwt.getSubject(), serverId);
    }

    @GetMapping("/invites/{code}")
    public InvitePreview preview(@PathVariable String code) {
        return invites.preview(code);
    }

    @PostMapping("/invites/{code}/join")
    public ServerResponse join(@AuthenticationPrincipal Jwt jwt, @PathVariable String code) {
        return invites.join(jwt.getSubject(), code);
    }

    @DeleteMapping("/servers/{serverId}/invites/{inviteId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void revoke(@AuthenticationPrincipal Jwt jwt, @PathVariable Long serverId, @PathVariable Long inviteId) {
        invites.revoke(jwt.getSubject(), serverId, inviteId);
    }
}
