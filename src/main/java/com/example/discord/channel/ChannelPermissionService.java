package com.example.discord.channel;

import com.example.discord.channel.dto.ChannelPermissionRequest;
import com.example.discord.channel.dto.ChannelPermissionResponse;
import com.example.discord.permission.ChannelPermission;
import com.example.discord.permission.ChannelPermissionRepo;
import com.example.discord.permission.Permissions;
import com.example.discord.server.ServerAccessService;
import com.example.discord.server.ServerRepo;
import com.example.discord.server.exception.ServerNotFoundException;
import com.example.discord.server.role.ServerRole;
import com.example.discord.server.role.ServerRoleRepo;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

import static org.springframework.http.HttpStatus.*;

@Service
@Transactional(isolation = Isolation.READ_COMMITTED)
public class ChannelPermissionService {
    private static final long CHANNEL_BITS = Permissions.VIEW_CHANNEL | Permissions.SEND_MESSAGES
            | Permissions.MANAGE_MESSAGES | Permissions.ATTACH_FILES | Permissions.CONNECT | Permissions.SPEAK;

    private final ChannelRepo channels;
    private final ServerRepo servers;
    private final ServerAccessService access;
    private final ServerRoleRepo roles;
    private final ChannelPermissionRepo channelPermissionRepo;

    public ChannelPermissionService(ChannelRepo channels, ServerRepo servers, ServerAccessService access,
                                    ServerRoleRepo roles, ChannelPermissionRepo channelPermissionRepo) {
        this.channels = channels;
        this.servers = servers;
        this.access = access;
        this.roles = roles;
        this.channelPermissionRepo = channelPermissionRepo;
    }

    @Transactional(readOnly = true)
    public List<ChannelPermissionResponse> list(String username, Long id) {
        access.requirePermission(username, serverId(id), Permissions.ADMINISTRATOR);
        return channelPermissionRepo.findByChannel_Id(id).stream().map(ChannelPermissionResponse::from).toList();
    }

    public ChannelPermissionResponse put(String username, Long id, Long roleId, ChannelPermissionRequest request) {
        Channel channel = lockForAdmin(username, id);
        ServerRole role = roles.findByServerIdAndRoleId(channel.getServerId(), roleId)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Role not found"));
        if ((request.allow() & request.deny()) != 0 || ((request.allow() | request.deny()) & ~CHANNEL_BITS) != 0) {
            throw new ResponseStatusException(BAD_REQUEST, "Overlapping or unsupported permission bits");
        }
        ChannelPermission row = channelPermissionRepo.findByChannel_IdAndRole_RoleId(id, roleId)
                .orElseGet(() -> new ChannelPermission(channel, role));
        row.setMasks(request.allow(), request.deny());
        return ChannelPermissionResponse.from(channelPermissionRepo.save(row));
    }

    public void remove(String username, Long id, Long roleId) {
        lockForAdmin(username, id);
        channelPermissionRepo.findByChannel_IdAndRole_RoleId(id, roleId).ifPresent(channelPermissionRepo::delete);
    }

    private Long serverId(Long id) {
        return channels.findServerIdByChannelId(id)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Channel not found"));
    }

    private Channel lockForAdmin(String username, Long id) {
        Long serverId = serverId(id);
        access.access(username, servers.findByIdForUpdate(serverId).orElseThrow(ServerNotFoundException::new))
                .require(Permissions.ADMINISTRATOR);
        return channels.findByIdAndServerId(id, serverId)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Channel not found"));
    }
}
