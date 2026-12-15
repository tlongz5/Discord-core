package com.example.discord.server;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ServerRepo extends JpaRepository<Server, Long> {
    @Query("""
            select server from Server server
            join ServerMember member on member.id.serverId = server.id
            where member.id.userId = :userId
            order by member.joinedAt, server.id
            """)
    List<Server> findServersByUserId(@Param("userId") Long userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from Server s where s.id = :id")
    Optional<Server> findByIdForUpdate(@Param("id") Long id);
}
