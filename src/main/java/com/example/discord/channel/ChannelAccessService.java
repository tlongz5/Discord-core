package com.example.discord.channel;

import com.example.discord.permission.ChannelPermission;
import com.example.discord.permission.ChannelPermissionRepo;
import com.example.discord.permission.Permissions;
import com.example.discord.server.ServerAccessService;
import com.example.discord.server.ServerAccessService.Access;
import org.springframework.stereotype.Service;

import java.util.HashMap;
import java.util.Map;
import java.util.List;
import java.util.Set;

@Service
public class ChannelAccessService {
    private final ServerAccessService servers;
    private final ChannelPermissionRepo channelPermissionRepo;

    public ChannelAccessService(ServerAccessService servers, ChannelPermissionRepo channelPermissionRepo) {
        this.servers = servers;
        this.channelPermissionRepo = channelPermissionRepo;
    }

    Rules rules(String username, Long serverId) {
        Access actor = servers.access(username, serverId);
        return build(actor, isAdmin(actor) ? List.of() : channelPermissionRepo.findForRoles(serverId, actor.roleIds()));
    }

    public Access requireView(String username, Channel channel) {
        return requireView(servers.access(username, channel.getServerId()), channel);
    }

    // if user have permission for channel
    Access requireView(Access actor, Channel channel) {
        if (isAdmin(actor)) {
            return actor;
        }
        Set<Long> ids = channel.getParentId() == null ? Set.of(channel.getId())
                : Set.of(channel.getId(), channel.getParentId());
        Rules rules = build(actor, channelPermissionRepo.findForChannels(ids, actor.roleIds()));
        Access effective = rules.effective(channel.getParentId(), channel.getId());
        effective.require(Permissions.VIEW_CHANNEL);
        return effective;
    }

    // Bypass all restrictions if the user is an admin
    private boolean isAdmin(Access actor) {
        return Permissions.hasPermission(actor.permissions(), Permissions.ADMINISTRATOR);
    }

    private Rules build(Access actor, List<ChannelPermission> rows) {
        Map<Long, Mask> masks = new HashMap<>();
        for (ChannelPermission row : rows) {
            masks.merge(row.getChannelId(), new Mask(row.getAllow(), row.getDeny()), Mask::combine);
        }
        return new Rules(actor, masks);
    }

    // handle override permission for channel
    record Mask(long allow, long deny) {
        // when user has multiple roles
        Mask combine(Mask other) {
            return new Mask(allow | other.allow, deny | other.deny);
        }

        // Remove deny permissions and add allow permissions
        long apply(long permissions) {
            return (permissions & ~deny) | allow;
        }
    }

    record Rules(Access actor, Map<Long, Mask> masks) {

        // calculate the user's final permissions for the given channel
        public Access effective(Long parentId, Long id) {
            long permissions = actor.permissions();
            if (parentId != null && masks.containsKey(parentId)) {
                permissions = masks.get(parentId).apply(permissions);
                if (!Permissions.hasPermission(permissions, Permissions.VIEW_CHANNEL)) {
                    return withPermissions(0);
                }
            }
            if (masks.containsKey(id)) {
                permissions = masks.get(id).apply(permissions);
            }
            return withPermissions(permissions);
        }

        private Access withPermissions(long permissions) {
            return new Access(actor.userId(), actor.owner(), permissions, actor.highestPosition(), actor.roleIds());
        }
    }
}
