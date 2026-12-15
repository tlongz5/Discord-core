package com.example.discord.server.role.dto;

import com.example.discord.server.role.ServerRole;

public record RoleResponse(Long roleId, Long serverId, String name, Integer colorHex, long permissions, int position) {
    public static RoleResponse from(ServerRole role) {
        return new RoleResponse(role.getRoleId(), role.getServerId(), role.getName(), role.getColorHex(),
                role.getPermissions(), role.getPosition());
    }
}
