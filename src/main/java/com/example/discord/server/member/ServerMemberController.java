package com.example.discord.server.member;

import com.example.discord.server.member.dto.ServerMemberResponse;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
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
}
