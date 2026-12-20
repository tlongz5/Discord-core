package com.example.discord.server.member;

import com.example.discord.server.role.ServerRole;
import com.example.discord.server.role.ServerRoleRepo;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

import java.util.Set;

import static org.junit.jupiter.api.Assertions.assertEquals;

@SpringBootTest
@Transactional
class ServerMemberRolesTest {
    @Autowired ServerMemberRepo members;
    @Autowired ServerRoleRepo roles;
    @Autowired EntityManager entityManager;

    @Test
    void keepsDistinctRolesAfterReload() {
        ServerRole base = roles.save(ServerRole.defaultMember(1000L));
        ServerRole vip = roles.save(new ServerRole(1000L, "VIP", null, 0, 1));
        var member = new ServerMember(1000L, 7L, base.getRoleId());
        member.assignRole(vip.getRoleId());
        member.assignRole(vip.getRoleId());
        members.saveAndFlush(member);
        entityManager.clear();
        assertEquals(Set.of(base.getRoleId(), vip.getRoleId()), members.findById(member.getId()).orElseThrow().getRoleIds());
    }

    @Test
    void ignoresRolesOwnedByAnotherServer() {
        ServerRole base = roles.save(ServerRole.defaultMember(1000L));
        ServerRole foreign = roles.save(ServerRole.defaultMember(2000L));
        var member = new ServerMember(1000L, 7L, base.getRoleId());
        member.assignRole(foreign.getRoleId());
        members.saveAndFlush(member);
        assertEquals(java.util.List.of(base), members.findRoles(member.getId()));
    }
}
