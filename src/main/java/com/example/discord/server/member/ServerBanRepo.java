package com.example.discord.server.member;

import com.example.discord.server.member.dto.ServerBanResponse;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ServerBanRepo extends JpaRepository<ServerBan, ServerMemberId> {
    @Query("""
            select new com.example.discord.server.member.dto.ServerBanResponse(
                b.id.serverId,
                user.id,
                user.username,
                user.avatarUrl,
                user.avatarDecorationUrl,
                b.bannedAt
            )
            from ServerBan b
            join AppUser user on user.id = b.id.userId
            where b.id.serverId = :serverId
            order by user.username asc, user.id asc
            """)
    List<ServerBanResponse> findBansByServerId(@Param("serverId") Long serverId);

    @Modifying
    @Query("delete from ServerBan b where b.id.serverId = :serverId")
    void deleteForServer(Long serverId);
}
