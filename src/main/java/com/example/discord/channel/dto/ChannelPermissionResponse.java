package com.example.discord.channel.dto;

import com.example.discord.permission.ChannelPermission;

public record ChannelPermissionResponse(Long roleId, long allow, long deny) {
    public static ChannelPermissionResponse from(ChannelPermission row) {
        return new ChannelPermissionResponse(row.getRoleId(), row.getAllow(), row.getDeny());
    }
}
