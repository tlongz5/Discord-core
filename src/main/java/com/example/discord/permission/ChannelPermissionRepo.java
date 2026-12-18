package com.example.discord.permission;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;
import java.util.Set;

public interface ChannelPermissionRepo extends JpaRepository<ChannelPermission, Long> {
    @Query("""
            select p from ChannelPermission p
            where p.channel.serverId = :serverId and p.role.roleId in :roleIds
            """)
    List<ChannelPermission> findForRoles(Long serverId, Set<Long> roleIds);

    @Query("""
            select p from ChannelPermission p
            where p.channel.id in :channelIds and p.role.roleId in :roleIds
            """)
    List<ChannelPermission> findForChannels(Set<Long> channelIds, Set<Long> roleIds);

    boolean existsByRole_RoleId(Long roleId);

    List<ChannelPermission> findByChannel_Id(Long channelId);
    Optional<ChannelPermission> findByChannel_IdAndRole_RoleId(Long channelId, Long roleId);
}
