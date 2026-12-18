package com.example.discord.channel.dto;

import com.example.discord.channel.Channel;
import com.example.discord.channel.ChannelType;

public record ChannelResponse(
        Long id,
        Long serverId,
        Long parentId,
        String name,
        ChannelType type,
        int position
) {
    public static ChannelResponse from(Channel channel) {
        return new ChannelResponse(channel.getId(), channel.getServerId(), channel.getParentId(),
                channel.getName(), channel.getType(), channel.getPosition());
    }
}
