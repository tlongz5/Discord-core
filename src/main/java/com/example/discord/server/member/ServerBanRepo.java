package com.example.discord.server.member;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface ServerBanRepo extends JpaRepository<ServerBan, ServerMemberId> {
    @Modifying
    @Query("delete from ServerBan b where b.id.serverId = :serverId")
    void deleteForServer(Long serverId);
}
