package com.example.discord.server.member;

import com.example.discord.server.member.dto.ServerBanResponse;
import com.example.discord.server.member.dto.ServerMemberResponse;
import com.example.discord.server.member.dto.UpdateNicknameRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api")
public class ServerMemberController {
    private final ServerMemberService serverMemberService;

    public ServerMemberController(ServerMemberService serverMemberService) {
        this.serverMemberService = serverMemberService;
    }

    @GetMapping("/servers/{serverId}/members")
    public List<ServerMemberResponse> getMembers(@AuthenticationPrincipal Jwt jwt, @PathVariable Long serverId) {
        return serverMemberService.getMembers(jwt.getSubject(), serverId);
    }

    @PatchMapping("/servers/{serverId}/members/me")
    public ServerMemberResponse updateMyNickname(@AuthenticationPrincipal Jwt jwt,
                                                 @PathVariable Long serverId,
                                                 @Valid @RequestBody UpdateNicknameRequest request) {
        return serverMemberService.updateMyNickname(jwt.getSubject(), serverId, request);
    }

    @DeleteMapping("/servers/{serverId}/members/me")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void leave(@AuthenticationPrincipal Jwt jwt, @PathVariable Long serverId) {
        serverMemberService.leave(jwt.getSubject(), serverId);
    }

    @DeleteMapping("/servers/{serverId}/members/{userId:\\d+}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void kick(@AuthenticationPrincipal Jwt jwt, @PathVariable Long serverId, @PathVariable Long userId) {
        serverMemberService.kick(jwt.getSubject(), serverId, userId);
    }

    @GetMapping("/servers/{serverId}/bans")
    public List<ServerBanResponse> getBans(@AuthenticationPrincipal Jwt jwt, @PathVariable Long serverId) {
        return serverMemberService.getBans(jwt.getSubject(), serverId);
    }

    @PutMapping("/servers/{serverId}/bans/{userId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void ban(@AuthenticationPrincipal Jwt jwt, @PathVariable Long serverId, @PathVariable Long userId) {
        serverMemberService.ban(jwt.getSubject(), serverId, userId);
    }

    @DeleteMapping("/servers/{serverId}/bans/{userId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void unban(@AuthenticationPrincipal Jwt jwt, @PathVariable Long serverId, @PathVariable Long userId) {
        serverMemberService.unban(jwt.getSubject(), serverId, userId);
    }
}
