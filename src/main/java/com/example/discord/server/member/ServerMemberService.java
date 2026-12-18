package com.example.discord.server.member;

import com.example.discord.permission.Permissions;
import com.example.discord.server.Server;
import com.example.discord.server.ServerAccessService.Access;
import com.example.discord.server.ServerAccessService;
import com.example.discord.server.ServerRepo;
import com.example.discord.server.exception.ServerAccessDeniedException;
import com.example.discord.server.exception.ServerNotFoundException;
import com.example.discord.server.invite.ServerInviteRepo;
import com.example.discord.server.member.dto.ServerMemberResponse;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
@Transactional(readOnly = true)
public class ServerMemberService {
    private final ServerMemberRepo serverMemberRepo;
    private final ServerAccessService serverAccessService;
    private final ServerRepo serverRepo;
    private final ServerBanRepo serverBanRepo;
    private final ServerInviteRepo serverInviteRepo;

    public ServerMemberService(ServerMemberRepo serverMemberRepo, ServerAccessService serverAccessService,
                               ServerRepo serverRepo, ServerBanRepo serverBanRepo,
                               ServerInviteRepo serverInviteRepo) {
        this.serverRepo = serverRepo;
        this.serverBanRepo = serverBanRepo;
        this.serverInviteRepo = serverInviteRepo;
        this.serverMemberRepo = serverMemberRepo;
        this.serverAccessService = serverAccessService;
    }

    public List<ServerMemberResponse> getMembers(String username, Long serverId) {
        serverAccessService.requireMembership(username, serverId);
        return serverMemberRepo.findMembersByServerId(serverId);
    }

    @Transactional
    public void ban(String username, Long serverId, Long userId) {
        Server server = lockServer(serverId);
        Access actor = requireBanPermission(username, server);
        if (server.isOwner(userId) || actor.userId().equals(userId)) {
            throw new ServerAccessDeniedException();
        }

        ServerMemberId id = new ServerMemberId(serverId, userId);
        if (serverBanRepo.existsById(id)) {
            return;
        }
        ServerMember target = serverMemberRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Member not found"));
        if (!actor.owner() && serverMemberRepo.findRoles(id).stream()
                .anyMatch(role -> role.getPosition() >= actor.highestPosition())) {
            throw new ServerAccessDeniedException();
        }

        serverBanRepo.save(new ServerBan(id));
        serverInviteRepo.deleteByCreator(serverId, userId);
        serverMemberRepo.delete(target);
    }

    @Transactional
    public void unban(String username, Long serverId, Long userId) {
        requireBanPermission(username, lockServer(serverId));
        serverBanRepo.deleteById(new ServerMemberId(serverId, userId));
    }

    private Server lockServer(Long serverId) {
        return serverRepo.findByIdForUpdate(serverId).orElseThrow(ServerNotFoundException::new);
    }

    private Access requireBanPermission(String username, Server server) {
        Access actor = serverAccessService.access(username, server);
        actor.require(Permissions.BAN_MEMBERS);
        return actor;
    }
}
