package com.example.discord.server.role;

import com.example.discord.permission.ChannelPermissionRepo;
import com.example.discord.permission.Permissions;
import com.example.discord.server.Server;
import com.example.discord.server.ServerAccessService;
import com.example.discord.server.ServerAccessService.Access;
import com.example.discord.server.ServerRepo;
import com.example.discord.server.exception.ServerAccessDeniedException;
import com.example.discord.server.exception.ServerNotFoundException;
import com.example.discord.server.member.ServerMember;
import com.example.discord.server.member.ServerMemberId;
import com.example.discord.server.member.ServerMemberRepo;
import com.example.discord.server.role.dto.RoleRequest;
import com.example.discord.server.role.dto.RoleResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

import static org.springframework.http.HttpStatus.*;

@Service
@Transactional
public class ServerRoleService {
    private final ChannelPermissionRepo channelPermissionRepo;
    private final ServerRepo servers;
    private final ServerRoleRepo roles;
    private final ServerMemberRepo members;
    private final ServerAccessService access;

    public ServerRoleService(ServerRepo servers, ServerRoleRepo roles, ServerMemberRepo members,
                             ServerAccessService access, ChannelPermissionRepo channelPermissionRepo) {
        this.channelPermissionRepo = channelPermissionRepo;
        this.servers = servers;
        this.roles = roles;
        this.members = members;
        this.access = access;
    }

    @Transactional(readOnly = true)
    public List<RoleResponse> list(String username, Long serverId) {
        access.requireMembership(username, serverId);
        return roles.findByServerIdOrderByPositionDescRoleIdAsc(serverId).stream()
                .map(RoleResponse::from).toList();
    }

    public RoleResponse create(String username, Long serverId, RoleRequest request) {
        Access actor = manager(username, lockServer(serverId));
        validate(actor, request, false);
        ServerRole role = new ServerRole(serverId, request.name(), request.colorHex(),
                request.permissions(), request.position());
        return RoleResponse.from(roles.save(role));
    }

    public RoleResponse replace(String username, Long serverId, Long roleId, RoleRequest request) {
        Access actor = manager(username, lockServer(serverId));
        ServerRole role = requireRole(serverId, roleId);
        requireControl(actor, role);
        validate(actor, request, role.isDefaultRole());
        role.update(request.name(), request.colorHex(), request.permissions(), request.position());
        return RoleResponse.from(role);
    }

    public void delete(String username, Long serverId, Long roleId) {
        Access actor = manager(username, lockServer(serverId));
        ServerRole role = requireRole(serverId, roleId);
        requireControl(actor, role);
        if (role.isDefaultRole()) {
            throw new ResponseStatusException(CONFLICT, "Cannot delete a base role");
        }
        members.removeAssignments(serverId, roleId);
        roles.delete(role);
    }

    public void setAssigned(String username, Long serverId, Long userId, Long roleId, boolean assigned) {
        Server server = lockServer(serverId);
        Access actor = manager(username, server);
        ServerRole role = requireRole(serverId, roleId);
        requireControl(actor, role);
        ServerMember target = members.findById(new ServerMemberId(serverId, userId))
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Member not found"));
        if (!actor.owner() && (server.isOwner(userId) || actor.userId().equals(userId)
                || members.findRoles(target.getId()).stream()
                .anyMatch(r -> r.getPosition() >= actor.highestPosition()))) {
            throw new ServerAccessDeniedException();
        }
        if (!assigned && role.isDefaultRole()) {
            throw new ResponseStatusException(CONFLICT, "Cannot revoke the base role");
        }
        if (assigned) {
            target.assignRole(roleId);
        } else {
            target.revokeRole(roleId);
        }
    }

    private Server lockServer(Long id) {
        return servers.findByIdForUpdate(id).orElseThrow(ServerNotFoundException::new);
    }

    private Access manager(String username, Server server) {
        Access actor = access.access(username, server);
        actor.require(Permissions.MANAGE_ROLES);
        return actor;
    }

    private ServerRole requireRole(Long serverId, Long roleId) {
        return roles.findByServerIdAndRoleId(serverId, roleId)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Role not found"));
    }

    private void validate(Access actor, RoleRequest request, boolean base) {
        if ((request.permissions() & ~Permissions.ALL_PERMISSIONS) != 0 || (request.position() == 0) != base) {
            throw new ResponseStatusException(BAD_REQUEST, "Unknown permission or invalid role position");
        }
        requireControl(actor, request.position(), request.permissions());
    }

    private void requireControl(Access actor, ServerRole role) {
        requireControl(actor, role.getPosition(), role.getPermissions());
        // A zero-bit role can still grant access to private channels.
        if (!Permissions.hasPermission(actor.permissions(), Permissions.ADMINISTRATOR)
                && channelPermissionRepo.existsByRole_RoleId(role.getRoleId())) {
            throw new ServerAccessDeniedException();
        }
    }

    private void requireControl(Access actor, int position, long permissions) {
        if (!actor.owner() && (position == 0 || position >= actor.highestPosition())) {
            throw new ServerAccessDeniedException();
        }
        actor.require(permissions);
    }
}
