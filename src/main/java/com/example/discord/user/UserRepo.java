package com.example.discord.user;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

public interface UserRepo extends JpaRepository<AppUser, Long> {
    Optional<AppUser> findByUsername(String username);
    boolean existsByUsername(String username);
    boolean existsByEmail(String email);

    @Modifying
    @Transactional
    @Query("""
        update AppUser user set user.password = :newHash
        where user.id = :id and user.password = :oldHash
    """)
    int changePassword(
      @Param("id") Long id,
      @Param("oldHash") String oldHash,
      @Param("newHash") String newHash
    );
}
