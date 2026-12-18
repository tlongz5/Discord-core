package com.example.discord.server;

import com.example.discord.permission.Permissions;
import com.example.discord.server.exception.ServerAccessDeniedException;
import com.example.discord.server.exception.ServerNotFoundException;
import com.example.discord.server.member.ServerMemberId;
import com.example.discord.server.member.ServerMemberRepo;
import com.example.discord.server.role.ServerRole;
import com.example.discord.user.UserRepo;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Service
public class ServerAccessService {
    private final ServerRepo serverRepo;
    private final UserRepo userRepo;
    private final ServerMemberRepo serverMemberRepo;

    public ServerAccessService(ServerRepo serverRepo, UserRepo userRepo, ServerMemberRepo serverMemberRepo) {
        this.serverRepo = serverRepo;
        this.userRepo = userRepo;
        this.serverMemberRepo = serverMemberRepo;
    }

    public Access requireManageChannels(String username, Long serverId) {
        Access actor = access(username, serverId);
        actor.require(Permissions.MANAGE_CHANNELS);
        return actor;
    }

    public Long requireUserId(String username) {
        return userRepo.findByUsername(username)
                .orElseThrow(() -> new UsernameNotFoundException("User not found"))
                .getId();
    }

    public Server requireMembership(String username, Long serverId) {
        Long userId = requireUserId(username);
        Server server = serverRepo.findById(serverId).orElseThrow(ServerNotFoundException::new);
        if (!server.isOwner(userId) && !serverMemberRepo.isActiveMember(new ServerMemberId(serverId, userId))) {
            throw new ServerAccessDeniedException();
        }
        return server;
    }

    public Server requireOwnerForUpdate(String username, Long serverId) {
        Long userId = requireUserId(username);
        Server server = serverRepo.findByIdForUpdate(serverId).orElseThrow(ServerNotFoundException::new);
        if (!server.isOwner(userId)) {
            throw new ServerAccessDeniedException();
        }
        return server;
    }

    public Server requirePermission(String username, Long serverId, long requiredPermission) {
        Server server = serverRepo.findById(serverId).orElseThrow(ServerNotFoundException::new);
        access(username, server).require(requiredPermission);
        return server;
    }

    public Access access(String username, Server server) {
        Long userId = requireUserId(username);
        if (server.isOwner(userId)) {
            return new Access(userId, true, Permissions.ALL_PERMISSIONS, Integer.MAX_VALUE, Set.of());
        }
        List<ServerRole> roles = serverMemberRepo.findRoles(new ServerMemberId(server.getId(), userId));
        if (roles.isEmpty()) {
            throw new ServerAccessDeniedException();
        }
        long permissions = 0;
        Set<Long> roleIds = new HashSet<>();
        int highest = 0;
        for (ServerRole role : roles) {
            roleIds.add(role.getRoleId());
            permissions |= role.getPermissions();
            highest = Math.max(highest, role.getPosition());
        }
        return new Access(userId, false, permissions, highest, Set.copyOf(roleIds));
    }

    public Access access(String username, Long serverId) {
        return access(username, serverRepo.findById(serverId).orElseThrow(ServerNotFoundException::new));
    }

    public record Access(
            Long userId,
            boolean owner,
            long permissions,
            int highestPosition,
            Set<Long> roleIds) {
        public void require(long required) {
            if (!owner && !Permissions.hasPermission(permissions, required)) {
                throw new ServerAccessDeniedException();
            }
        }
    }
}
