package com.example.discord;

import com.example.discord.auth.jwt.JwtService;
import com.example.discord.permission.Permissions;
import com.example.discord.server.ServerService;
import com.example.discord.server.dto.CreateServerRequest;
import com.example.discord.server.role.ServerRoleService;
import com.example.discord.server.role.dto.RoleRequest;
import com.example.discord.user.AppUser;
import com.example.discord.user.Role;
import com.example.discord.user.UserRepo;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.web.FilterChainProxy;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
class ServerMemberIntegrationTest {
    @Autowired WebApplicationContext context;
    @Autowired FilterChainProxy security;
    @Autowired ObjectMapper mapper;
    @Autowired JwtService jwt;
    @Autowired UserRepo users;
    @Autowired ServerService servers;
    @Autowired ServerRoleService roles;

    private MockMvc mvc;
    private AppUser owner, moderator, member, outsider;
    private Long serverId;
    private String inviteCode;

    @BeforeEach
    void setup() throws Exception {
        mvc = MockMvcBuilders.webAppContextSetup(context).addFilters(security).build();
        owner = user("https://cdn.example.org/owner.png");
        moderator = user("https://cdn.example.org/mod.png");
        member = user("https://cdn.example.org/member.png");
        outsider = user(null);

        serverId = servers.createServer(owner.getUsername(), new CreateServerRequest("Community", null)).id();
        inviteCode = call(owner, "POST", "/api/servers/" + serverId + "/invites", null, 201).get("code").asString();
        call(moderator, "POST", "/api/invites/" + inviteCode + "/join", null, 200);
        call(member, "POST", "/api/invites/" + inviteCode + "/join", null, 200);
    }

    private AppUser user(String avatarUrl) {
        String name = "u_" + UUID.randomUUID().toString().replace("-", "").substring(0, 16);
        AppUser u = new AppUser(name, name + "@example.org", "unused", Role.USER);
        u.setAvatarUrl(avatarUrl);
        return users.save(u);
    }

    private JsonNode call(AppUser user, String method, String path, String jsonBody, int expected) throws Exception {
        var req = request(HttpMethod.valueOf(method), path);
        if (user != null) {
            req.header("Authorization", "Bearer " + jwt.generateAccessToken(user.getUsername(), List.of("ROLE_USER")));
        }
        if (jsonBody != null) {
            req.contentType(MediaType.APPLICATION_JSON).content(jsonBody);
        }
        var response = mvc.perform(req).andExpect(status().is(expected)).andReturn().getResponse();
        return response.getContentAsByteArray().length == 0 ? null : mapper.readTree(response.getContentAsByteArray());
    }

    @Test
    void updatesAndClearsOwnNickname() throws Exception {
        String mePath = "/api/servers/" + serverId + "/members/me";
        call(outsider, "PATCH", mePath, "{\"nickname\":\"Ghost\"}", 403);
        call(member, "PATCH", mePath, "{}", 400);

        JsonNode updated = call(member, "PATCH", mePath, "{\"nickname\":\"  chiến thần  \"}", 200);
        assertEquals("chiến thần", updated.get("nickname").asString());
        assertEquals("chiến thần", updated.get("displayName").asString());

        JsonNode cleared = call(member, "PATCH", mePath, "{\"nickname\":null}", 200);
        assertTrue(cleared.get("nickname").isNull());
        assertEquals(member.getUsername(), cleared.get("displayName").asString());
    }

    @Test
    void allowsMembersToLeaveButPreventsOwnerFromLeaving() throws Exception {
        String mePath = "/api/servers/" + serverId + "/members/me";
        call(owner, "DELETE", mePath, null, 409);

        String memberInvite = call(member, "POST", "/api/servers/" + serverId + "/invites", null, 201)
                .get("code").asString();
        call(member, "DELETE", mePath, null, 204);

        call(member, "GET", "/api/servers/" + serverId + "/members", null, 403);
        call(null, "GET", "/api/invites/" + memberInvite, null, 404);

        // Left member is not banned and can join again using owner's invite
        call(member, "POST", "/api/invites/" + inviteCode + "/join", null, 200);
        assertEquals(3, call(owner, "GET", "/api/servers/" + serverId + "/members", null, 200).size());
    }

    @Test
    void kicksLowerMembersAndEnforcesRoleHierarchy() throws Exception {
        Long modRoleId = roles.create(owner.getUsername(), serverId,
                new RoleRequest("Mod", 0x00FF00, Permissions.KICK_MEMBERS, 2)).roleId();
        Long seniorRoleId = roles.create(owner.getUsername(), serverId,
                new RoleRequest("Senior", 0xFF0000, 0L, 3)).roleId();
        roles.setAssigned(owner.getUsername(), serverId, moderator.getId(), modRoleId, true);

        String kickMemberPath = "/api/servers/" + serverId + "/members/" + member.getId();
        String kickOwnerPath = "/api/servers/" + serverId + "/members/" + owner.getId();
        String kickSelfPath = "/api/servers/" + serverId + "/members/" + moderator.getId();

        // Member lacks KICK_MEMBERS
        call(member, "DELETE", kickSelfPath, null, 403);
        // Moderator cannot kick owner or self
        call(moderator, "DELETE", kickOwnerPath, null, 403);
        call(moderator, "DELETE", kickSelfPath, null, 403);

        // Moderator cannot kick higher-positioned member
        roles.setAssigned(owner.getUsername(), serverId, member.getId(), seniorRoleId, true);
        call(moderator, "DELETE", kickMemberPath, null, 403);

        // Once higher role is removed, moderator can kick member
        roles.setAssigned(owner.getUsername(), serverId, member.getId(), seniorRoleId, false);
        call(moderator, "DELETE", kickMemberPath, null, 204);
        assertEquals(2, call(owner, "GET", "/api/servers/" + serverId + "/members", null, 200).size());

        // Kicked user is not banned and may rejoin
        call(member, "POST", "/api/invites/" + inviteCode + "/join", null, 200);
        assertEquals(3, call(owner, "GET", "/api/servers/" + serverId + "/members", null, 200).size());
    }

    @Test
    void listsBannedUsersWithProfileAndRemovesAfterUnban() throws Exception {
        String bansPath = "/api/servers/" + serverId + "/bans";
        call(member, "GET", bansPath, null, 403);
        assertEquals(0, call(owner, "GET", bansPath, null, 200).size());

        call(owner, "PUT", bansPath + "/" + member.getId(), null, 204);
        JsonNode bans = call(owner, "GET", bansPath, null, 200);
        assertEquals(1, bans.size());
        JsonNode banned = bans.get(0);
        assertEquals(member.getId(), banned.get("userId").asLong());
        assertEquals(member.getUsername(), banned.get("username").asString());
        assertEquals("https://cdn.example.org/member.png", banned.get("avatarUrl").asString());
        assertFalse(banned.get("bannedAt").isNull());

        call(owner, "DELETE", bansPath + "/" + member.getId(), null, 204);
        assertEquals(0, call(owner, "GET", bansPath, null, 200).size());
    }
}
