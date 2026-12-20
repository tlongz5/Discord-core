package com.example.discord.server.member;

import com.example.discord.permission.Permissions;
import com.example.discord.server.Server;
import com.example.discord.server.ServerAccessService.Access;
import com.example.discord.server.ServerAccessService;
import com.example.discord.server.ServerRepo;
import com.example.discord.server.exception.ServerAccessDeniedException;
import com.example.discord.server.exception.ServerNotFoundException;
import com.example.discord.server.invite.ServerInviteRepo;
import com.example.discord.server.member.dto.ServerBanResponse;
import com.example.discord.server.member.dto.ServerMemberResponse;
import com.example.discord.server.member.dto.UpdateNicknameRequest;
import com.example.discord.user.AppUser;
import com.example.discord.user.UserRepo;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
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
    private final UserRepo userRepo;

    public ServerMemberService(ServerMemberRepo serverMemberRepo, ServerAccessService serverAccessService,
                               ServerRepo serverRepo, ServerBanRepo serverBanRepo,
                               ServerInviteRepo serverInviteRepo, UserRepo userRepo) {
        this.serverRepo = serverRepo;
        this.serverBanRepo = serverBanRepo;
        this.serverInviteRepo = serverInviteRepo;
        this.serverMemberRepo = serverMemberRepo;
        this.serverAccessService = serverAccessService;
        this.userRepo = userRepo;
    }

    public List<ServerMemberResponse> getMembers(String username, Long serverId) {
        serverAccessService.requireMembership(username, serverId);
        return serverMemberRepo.findMembersByServerId(serverId);
    }

    @Transactional
    public ServerMemberResponse updateMyNickname(String username, Long serverId, UpdateNicknameRequest request) {
        Server server = lockServer(serverId);
        Access actor = serverAccessService.access(username, server);
        AppUser user = userRepo.findById(actor.userId())
                .orElseThrow(() -> new UsernameNotFoundException("User not found"));
        ServerMember member = serverMemberRepo.findById(new ServerMemberId(serverId, actor.userId()))
                .orElseThrow(ServerAccessDeniedException::new);
        member.changeNickname(request.getNickname());
        return new ServerMemberResponse(member, user.getUsername(), user.getAvatarUrl(), user.getAvatarDecorationUrl());
    }

    @Transactional
    public void leave(String username, Long serverId) {
        Server server = lockServer(serverId);
        Access actor = serverAccessService.access(username, server);
        if (actor.owner()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Server owner cannot leave the server");
        }
        ServerMember member = serverMemberRepo.findById(new ServerMemberId(serverId, actor.userId()))
                .orElseThrow(ServerAccessDeniedException::new);
        serverInviteRepo.deleteByCreator(serverId, actor.userId());
        serverMemberRepo.delete(member);
    }

    @Transactional
    public void kick(String username, Long serverId, Long userId) {
        Server server = lockServer(serverId);
        Access actor = requirePermission(username, server, Permissions.KICK_MEMBERS);
        ServerMember target = requireManageableTarget(server, actor, userId);
        serverInviteRepo.deleteByCreator(serverId, userId);
        serverMemberRepo.delete(target);
    }

    public List<ServerBanResponse> getBans(String username, Long serverId) {
        serverAccessService.requirePermission(username, serverId, Permissions.BAN_MEMBERS);
        return serverBanRepo.findBansByServerId(serverId);
    }

    @Transactional
    public void ban(String username, Long serverId, Long userId) {
        Server server = lockServer(serverId);
        Access actor = requirePermission(username, server, Permissions.BAN_MEMBERS);
        if (server.isOwner(userId) || actor.userId().equals(userId)) {
            throw new ServerAccessDeniedException();
        }

        ServerMemberId id = new ServerMemberId(serverId, userId);
        if (serverBanRepo.existsById(id)) {
            return;
        }
        ServerMember target = requireManageableTarget(server, actor, userId);

        serverBanRepo.save(new ServerBan(id));
        serverInviteRepo.deleteByCreator(serverId, userId);
        serverMemberRepo.delete(target);
    }

    @Transactional
    public void unban(String username, Long serverId, Long userId) {
        requirePermission(username, lockServer(serverId), Permissions.BAN_MEMBERS);
        serverBanRepo.deleteById(new ServerMemberId(serverId, userId));
    }

    private ServerMember requireManageableTarget(Server server, Access actor, Long userId) {
        if (server.isOwner(userId) || actor.userId().equals(userId)) {
            throw new ServerAccessDeniedException();
        }
        ServerMemberId id = new ServerMemberId(server.getId(), userId);
        ServerMember target = serverMemberRepo.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Member not found"));
        if (!actor.owner() && serverMemberRepo.findRoles(id).stream()
                .anyMatch(role -> role.getPosition() >= actor.highestPosition())) {
            throw new ServerAccessDeniedException();
        }
        return target;
    }

    private Server lockServer(Long serverId) {
        return serverRepo.findByIdForUpdate(serverId).orElseThrow(ServerNotFoundException::new);
    }

    private Access requirePermission(String username, Server server, long permission) {
        Access actor = serverAccessService.access(username, server);
        actor.require(permission);
        return actor;
    }
}
