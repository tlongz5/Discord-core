package com.example.discord.server.invite;

import com.example.discord.permission.Permissions;
import com.example.discord.server.Server;
import com.example.discord.server.ServerAccessService;
import com.example.discord.server.ServerRepo;
import com.example.discord.server.dto.ServerResponse;
import com.example.discord.server.exception.ServerAccessDeniedException;
import com.example.discord.server.exception.ServerNotFoundException;
import com.example.discord.server.invite.dto.CreatedInviteResponse;
import com.example.discord.server.invite.dto.InvitePreview;
import com.example.discord.server.invite.dto.InviteResponse;
import com.example.discord.server.member.ServerBanRepo;
import com.example.discord.server.member.ServerMember;
import com.example.discord.server.member.ServerMemberId;
import com.example.discord.server.member.ServerMemberRepo;
import com.example.discord.server.role.ServerRole;
import com.example.discord.server.role.ServerRoleRepo;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.List;

import static org.springframework.http.HttpStatus.*;

@Service
@Transactional(readOnly = true)
public class ServerInviteService {
    private final InviteCodeGenerator codes;
    private final ServerInviteRepo invites;
    private final ServerRepo servers;
    private final ServerAccessService access;
    private final ServerMemberRepo members;
    private final ServerBanRepo bans;
    private final ServerRoleRepo roles;

    public ServerInviteService(InviteCodeGenerator codes, ServerInviteRepo invites, ServerRepo servers,
                               ServerAccessService access, ServerMemberRepo members, ServerBanRepo bans,
                               ServerRoleRepo roles) {
        this.codes = codes;
        this.invites = invites;
        this.servers = servers;
        this.access = access;
        this.members = members;
        this.bans = bans;
        this.roles = roles;
    }

    @Transactional
    public CreatedInviteResponse create(String username, Long serverId) {
        var actor = access.access(username, lockServer(serverId));
        actor.require(Permissions.CREATE_INSTANT_INVITE);

        String code = codes.generateCode();
        String codeHash = hash(code);
        ServerInvite invite = invites.save(new ServerInvite(serverId, actor.userId(), codeHash));
        return new CreatedInviteResponse(invite.getId(), code, invite.getExpiresAt());
    }

    public List<InviteResponse> list(String username, Long serverId) {
        var actor = access.access(username, serverId);
        boolean admin = Permissions.hasPermission(actor.permissions(), Permissions.ADMINISTRATOR);
        return invites.findActive(serverId, admin ? null : actor.userId(), Instant.now()).stream()
                .map(InviteResponse::from)
                .toList();
    }

    public InvitePreview preview(String code) {
        ServerInvite invite = requireActive(hash(code));
        Server server = servers.findById(invite.getServerId()).orElseThrow(ServerInviteService::missing);
        return new InvitePreview(server.getName(), invite.getExpiresAt());
    }

    @Transactional(isolation = Isolation.READ_COMMITTED)
    public ServerResponse join(String username, String code) {
        String hash = hash(code);
        Long serverId = invites.findServerIdByHash(hash).orElseThrow(ServerInviteService::missing);

        // Ban, revoke and other joins lock this same server. Check the latest state after waiting.
        Server server = lockServer(serverId);
        requireActive(hash);
        Long userId = access.requireUserId(username);
        ServerMemberId id = new ServerMemberId(serverId, userId);
        if (bans.existsById(id)) {
            throw new ServerAccessDeniedException();
        }
        if (!members.existsById(id)) {
            ServerRole base = roles.findByServerIdAndPosition(serverId, 0)
                    .orElseThrow(() -> new ResponseStatusException(CONFLICT, "Missing default role"));
            members.save(new ServerMember(serverId, userId, base.getRoleId()));
        }
        return ServerResponse.from(server);
    }

    @Transactional
    public void revoke(String username, Long serverId, Long inviteId) {
        var actor = access.access(username, lockServer(serverId));
        ServerInvite invite = invites.findByServerIdAndId(serverId, inviteId)
                .orElseThrow(ServerInviteService::missing);
        if (!actor.userId().equals(invite.getCreatorId())) {
            actor.require(Permissions.ADMINISTRATOR);
        }
        invites.delete(invite);
    }

    private ServerInvite requireActive(String hash) {
        ServerInvite invite = invites.findByCodeHash(hash).orElseThrow(ServerInviteService::missing);
        if (invite.isExpired()) {
            throw new ResponseStatusException(GONE, "Invite expired");
        }
        return invite;
    }

    private String hash(String code) {
        if (!code.matches("[A-Za-z0-9_-]{32}")) {
            throw missing();
        }
        try {
            return codes.hashInviteCode(code);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 is unavailable", ex);
        }
    }

    private Server lockServer(Long id) {
        return servers.findByIdForUpdate(id).orElseThrow(ServerNotFoundException::new);
    }

    private static ResponseStatusException missing() {
        return new ResponseStatusException(NOT_FOUND, "Invite not found");
    }
}
