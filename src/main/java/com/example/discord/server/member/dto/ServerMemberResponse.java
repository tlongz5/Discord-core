package com.example.discord.server.member.dto;

import com.example.discord.server.member.ServerMember;

import java.time.Instant;
import java.util.Set;

// merge 2 bang
public record ServerMemberResponse(
        Long serverId,
        Long userId,
        String username,
        String nickname,
        String displayName,
        String avatarUrl,
        String avatarDecorationUrl,
        Set<Long> roleIds,
        Instant joinedAt
) {
    public ServerMemberResponse(ServerMember member, String username, String avatarUrl, String avatarDecorationUrl) {
        this(member.getServerId(), member.getUserId(), username, member.getNickname(),
                member.displayNameOr(username), avatarUrl, avatarDecorationUrl,
                member.getRoleIds(), member.getJoinedAt());
    }
}
