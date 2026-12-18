package com.example.discord.server.invite;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface ServerInviteRepo extends JpaRepository<ServerInvite, Long> {
    Optional<ServerInvite> findByCodeHash(String codeHash);

    Optional<ServerInvite> findByServerIdAndId(Long serverId, Long id);

    @Query("select i.serverId from ServerInvite i where i.codeHash = :hash")
    Optional<Long> findServerIdByHash(String hash);

    @Query("""
            select i from ServerInvite i
            where i.serverId = :serverId and i.expiresAt > :now
              and (:creatorId is null or i.creatorId = :creatorId)
            order by i.id desc
            """)
    List<ServerInvite> findActive(Long serverId, Long creatorId, Instant now);

    @Modifying
    @Query("delete from ServerInvite i where i.serverId = :serverId and i.creatorId = :creatorId")
    void deleteByCreator(Long serverId, Long creatorId);

    @Modifying
    @Query("delete from ServerInvite i where i.serverId = :serverId")
    void deleteForServer(Long serverId);
}
