package com.example.discord.server.member;

import com.example.discord.server.member.dto.ServerMemberResponse;
import com.example.discord.server.ServerAccessService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional(readOnly = true)
public class ServerMemberService {
    private final ServerMemberRepo serverMemberRepo;
    private final ServerAccessService serverAccessService;

    public ServerMemberService(ServerMemberRepo serverMemberRepo, ServerAccessService serverAccessService) {
        this.serverMemberRepo = serverMemberRepo;
        this.serverAccessService = serverAccessService;
    }

    public List<ServerMemberResponse> getMembers(String username, Long serverId) {
        serverAccessService.requireMembership(username, serverId);
        return serverMemberRepo.findMembersByServerId(serverId);
    }
}
