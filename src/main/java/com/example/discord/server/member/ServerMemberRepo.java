package com.example.discord.server.member;

import com.example.discord.server.member.dto.ServerMemberResponse;
import com.example.discord.server.role.ServerRole;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ServerMemberRepo extends JpaRepository<ServerMember, ServerMemberId> {

    //get list member in server
    @Query("""
            select new com.example.discord.server.member.dto.ServerMemberResponse(
                member,
                user.username,
                user.avatarUrl,
                user.avatarDecorationUrl
            )
            from ServerMember member
            join AppUser user on user.id = member.id.userId
            where member.id.serverId = :serverId
            order by member.joinedAt, member.id.userId
            """)
    List<ServerMemberResponse> findMembersByServerId(@Param("serverId") Long serverId);

    @Query("""
            select r from ServerMember m, ServerRole r
            where m.id = :id and r.serverId = m.id.serverId
              and r.roleId member of m.roleIds
              and not exists (select 1 from ServerBan b where b.id = m.id)
            """)
    List<ServerRole> findRoles(@Param("id") ServerMemberId id);

    @Query("""
            select count(m) > 0 from ServerMember m
            where m.id = :id and not exists (select 1 from ServerBan b where b.id = m.id)
            """)
    boolean isActiveMember(ServerMemberId id);

    @Modifying
    @Query(value = "delete from server_member_roles where server_id = :serverId and role_id = :roleId",
            nativeQuery = true)
    void removeAssignments(Long serverId, Long roleId);

    // delete all member in server
    @Modifying
    @Query("delete from ServerMember member where member.id.serverId = :serverId")
    void deleteAllMembersInServer(@Param("serverId") Long serverId);
}
