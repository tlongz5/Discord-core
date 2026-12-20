package com.example.discord;

import com.example.discord.auth.jwt.JwtService;
import com.example.discord.server.ServerService;
import com.example.discord.server.dto.CreateServerRequest;
import com.example.discord.server.invite.InviteCodeGenerator;
import com.example.discord.server.invite.ServerInvite;
import com.example.discord.server.invite.ServerInviteRepo;
import com.example.discord.server.member.ServerMemberId;
import com.example.discord.server.member.ServerMemberRepo;
import com.example.discord.server.role.ServerRoleRepo;
import com.example.discord.user.AppUser;
import com.example.discord.user.Role;
import com.example.discord.user.UserRepo;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpMethod;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.web.FilterChainProxy;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
class ServerInviteIntegrationTest {
    @Autowired WebApplicationContext context;
    @Autowired FilterChainProxy security;
    @Autowired ObjectMapper mapper;
    @Autowired JwtService jwt;
    @Autowired UserRepo users;
    @Autowired ServerService servers;
    @Autowired ServerMemberRepo members;
    @Autowired ServerRoleRepo roles;
    @Autowired ServerInviteRepo invites;
    @Autowired InviteCodeGenerator codes;
    @Autowired JdbcTemplate jdbc;

    private MockMvc mvc;
    private AppUser owner, guest;
    private Long serverId;
    private String base;

    @BeforeEach
    void setup() {
        mvc = MockMvcBuilders.webAppContextSetup(context).addFilters(security).build();
        owner = user();
        guest = user();
        serverId = servers.createServer(owner.getUsername(), new CreateServerRequest("Gaming", null)).id();
        base = "/api/servers/" + serverId + "/invites";
    }

    private AppUser user() {
        String name = UUID.randomUUID().toString();
        return users.save(new AppUser(name, name + "@example.org", "unused", Role.USER));
    }

    private JsonNode call(AppUser user, String method, String path, int expected) throws Exception {
        var req = request(HttpMethod.valueOf(method), path);
        if (user != null) {
            req.header("Authorization", "Bearer " + jwt.generateAccessToken(user.getUsername(), List.of()));
        }
        var response = mvc.perform(req).andExpect(status().is(expected)).andReturn().getResponse();
        return response.getContentAsByteArray().length == 0 ? null : mapper.readTree(response.getContentAsByteArray());
    }

    @Test
    void storesOnlyHashAndReturnsCodeOnlyOnCreation() throws Exception {
        call(null, "POST", base, 401);
        call(guest, "POST", base, 403);
        JsonNode link = call(owner, "POST", base, 201);
        String code = link.get("code").asString();
        assertTrue(code.matches("[A-Za-z0-9_-]{32}"));
        assertEquals(Set.of("id", "code", "expiresAt"), Set.copyOf(link.propertyNames()));
        ServerInvite saved = invites.findById(link.get("id").asLong()).orElseThrow();
        Instant expiresAt = Instant.parse(link.get("expiresAt").asString());
        assertEquals(0, Duration.between(saved.getExpiresAt(), expiresAt).abs().toMillis());
        assertEquals(codes.hashInviteCode(code), saved.getCodeHash());
        assertTrue(saved.getCodeHash().matches("[a-f0-9]{64}"));
        assertEquals(Duration.ofDays(7), Duration.between(saved.getCreatedAt(), saved.getExpiresAt()));
        JsonNode list = call(owner, "GET", base, 200);
        assertEquals(1, list.size());
        assertFalse(list.toString().contains(code));
        assertFalse(list.toString().contains(saved.getCodeHash()));
        assertFalse(link.has("codeHash"));
    }

    @Test
    void supportsRepeatedJoinsAndChecksBans() throws Exception {
        JsonNode link = call(owner, "POST", base, 201);
        String path = "/api/invites/" + link.get("code").asString();
        JsonNode preview = call(null, "GET", path, 200);
        assertEquals("Gaming", preview.get("serverName").asString());
        assertFalse(preview.has("codeHash"));
        call(null, "POST", path + "/join", 401);
        call(guest, "POST", path + "/join", 200);
        call(guest, "POST", path + "/join", 200);
        call(user(), "POST", path + "/join", 200);
        Long roleId = roles.findByServerIdAndPosition(serverId, 0).orElseThrow().getRoleId();
        var id = new ServerMemberId(serverId, guest.getId());
        assertEquals(Set.of(roleId), members.findRoles(id).stream()
                .map(r -> r.getRoleId()).collect(java.util.stream.Collectors.toSet()));
        assertEquals(0, call(guest, "GET", base, 200).size());
        call(guest, "DELETE", base + "/" + link.get("id").asLong(), 403);
        String guestCode = call(guest, "POST", base, 201).get("code").asString();
        assertEquals(2, call(owner, "GET", base, 200).size());
        String ban = "/api/servers/" + serverId + "/bans/" + guest.getId();
        call(owner, "PUT", ban, 204);
        call(null, "GET", "/api/invites/" + guestCode, 404);
        call(guest, "POST", path + "/join", 403);
        call(owner, "DELETE", ban, 204);
        call(guest, "POST", path + "/join", 200);
    }

    @Test
    void rejectsExpiredAndRevokedInvites() throws Exception {
        JsonNode expired = call(owner, "POST", base, 201);
        jdbc.update("update server_invites set expires_at = created_at where id = ?", expired.get("id").asLong());
        String path = "/api/invites/" + expired.get("code").asString();
        call(null, "GET", path, 410);
        call(guest, "POST", path + "/join", 410);
        assertEquals(0, call(owner, "GET", base, 200).size());
        JsonNode link = call(owner, "POST", base, 201);
        call(owner, "DELETE", base + "/" + link.get("id").asLong(), 204);
        call(guest, "POST", "/api/invites/" + link.get("code").asString() + "/join", 404);
        assertFalse(members.existsById(new ServerMemberId(serverId, guest.getId())));
        call(owner, "DELETE", "/api/servers/" + serverId, 204);
        assertFalse(invites.existsById(expired.get("id").asLong()));
    }
}
