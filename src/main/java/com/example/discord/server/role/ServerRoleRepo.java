package com.example.discord.server.role;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ServerRoleRepo
        extends JpaRepository<ServerRole, Long> {
    List<ServerRole> findByServerIdOrderByPositionDescRoleIdAsc(Long serverId);

    Optional<ServerRole> findByServerIdAndRoleId(Long serverId, Long roleId);

    Optional<ServerRole> findByServerIdAndPosition(Long serverId, int position);

    @Modifying
    @Query("delete from ServerRole r where r.serverId = :serverId")
    void deleteByServerId(@Param("serverId") Long serverId);
}
