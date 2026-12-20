package com.example.discord.message;

import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;

public interface MessageRepo extends JpaRepository<Message, Long> {
    @Query("""
            select m from Message m join fetch m.author
            where m.channel.id = :channelId and (:before is null or m.id < :before)
            order by m.id desc
            """)
    List<Message> history(Long channelId, Long before, Pageable page);

    @Query("select m from Message m join fetch m.author where m.channel.id = :channelId and m.id = :id")
    Optional<Message> findByChannelIdAndId(Long channelId, Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select m from Message m where m.channel.id = :channelId and m.id = :id")
    Optional<Message> findForUpdate(Long channelId, Long id);
}
