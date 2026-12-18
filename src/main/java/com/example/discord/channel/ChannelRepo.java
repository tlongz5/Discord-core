package com.example.discord.channel;

import com.example.discord.channel.dto.ChannelResponse;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;

import java.util.List;
import java.util.Optional;

public interface ChannelRepo extends JpaRepository<Channel, Long> {
    List<ChannelResponse> findByServerIdOrderByPositionAscIdAsc(Long serverId);

    Optional<Channel> findByIdAndServerId(Long id, Long serverId);

    @Lock(LockModeType.PESSIMISTIC_READ)
    @Query("select c from Channel c where c.id = :id")
    Optional<Channel> findForMessage(Long id);

    boolean existsByParentId(Long parentId);

    Optional<Channel> findFirstByServerIdAndParentIdOrderByPositionDesc(Long serverId, Long parentId);

    @Query("select c.serverId from Channel c where c.id = :id")
    Optional<Long> findServerIdByChannelId(Long id);

    @Modifying
    @Query("delete from Channel c where c.serverId = :serverId")
    void deleteByServerId(@Param("serverId") Long serverId);
}
