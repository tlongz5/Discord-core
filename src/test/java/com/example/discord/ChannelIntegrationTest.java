package com.example.discord;

import com.example.discord.auth.jwt.JwtService;
import com.example.discord.message.MessageRepo;
import com.example.discord.message.MessageService;
import com.example.discord.message.dto.MessageRequest;
import com.example.discord.server.exception.ServerAccessDeniedException;
import jakarta.validation.ConstraintViolationException;
import org.springframework.web.server.ResponseStatusException;
import com.example.discord.permission.Permissions;
import com.example.discord.server.ServerService;
import com.example.discord.server.dto.CreateServerRequest;
import com.example.discord.server.member.ServerBanRepo;
import com.example.discord.server.member.ServerMemberId;
import com.example.discord.server.member.ServerMember;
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
import org.springframework.http.MediaType;
import org.springframework.security.web.FilterChainProxy;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
class ChannelIntegrationTest {
    @Autowired WebApplicationContext context;
    @Autowired FilterChainProxy security;
    @Autowired ObjectMapper mapper;
    @Autowired UserRepo users;
    @Autowired ServerMemberRepo members;
    @Autowired ServerBanRepo bans;
    @Autowired ServerRoleRepo roles;
    @Autowired ServerService servers;
    @Autowired MessageRepo messages;
    @Autowired MessageService chat;
    @Autowired JwtService jwt;

    private MockMvc mvc;
    private String owner, member, outsider, server, channels, text, category;
    private Long serverId, memberId, baseId;

    @BeforeEach
    void setup() throws Exception {
        mvc = MockMvcBuilders.webAppContextSetup(context).addFilters(security).build();
        owner = user().getUsername();
        AppUser other = user();
        member = other.getUsername();
        memberId = other.getId();
        outsider = user().getUsername();
        serverId = servers.createServer(owner, new CreateServerRequest("Gaming", null)).id();
        server = "/api/servers/" + serverId;
        channels = server + "/channels";
        baseId = roles.findByServerIdOrderByPositionDescRoleIdAsc(serverId).get(0).getRoleId();
        members.save(new ServerMember(serverId, memberId, baseId));
        for (JsonNode channel : call(owner, "GET", channels, null, 200)) {
            String path = "/api/channels/" + channel.get("id").asLong();
            if (channel.get("type").asString().equals("TEXT")) text = path;
            if (channel.get("type").asString().equals("CATEGORY")) category = path;
        }
        assertNotNull(text);
        assertNotNull(category);
    }

    private AppUser user() {
        String name = UUID.randomUUID().toString();
        return users.save(new AppUser(name, name + "@example.org", "unused", Role.USER));
    }

    private JsonNode call(String actor, String method, String url, String body, int code) throws Exception {
        var builder = request(HttpMethod.valueOf(method), url);
        if (actor != null) builder.header("Authorization", "Bearer " + jwt.generateAccessToken(actor, List.of()));
        if (body != null) builder.contentType(MediaType.APPLICATION_JSON).content(body);
        var result = mvc.perform(builder).andExpect(status().is(code)).andReturn().getResponse();
        return result.getContentAsByteArray().length == 0 ? null : mapper.readTree(result.getContentAsByteArray());
    }

    @Test
    void channels() throws Exception {
        call(null, "GET", channels, null, 401);
        call(outsider, "GET", channels, null, 403);
        call(member, "GET", text, null, 200);
        call(member, "DELETE", text, null, 403);
        call(owner, "DELETE", category, null, 409);
    }

    private static final String CATEGORY = """
            {"name":"Games","type":"CATEGORY"}
            """;
    private static final MessageRequest CONTENT = new MessageRequest("hello");

    private long id(String url) {
        return Long.parseLong(url.substring(url.lastIndexOf('/') + 1));
    }

    private String makeText(long parent) throws Exception {
        String body = """
                {"name":"chat","type":"TEXT","parentId":%d}
                """.formatted(parent);
        return "/api/channels/" + call(owner, "POST", channels, body, 201).get("id").asLong();
    }

    private String roleBody(long mask, int position) {
        return """
                {"name":"Role","permissions":%d,"position":%d}
                """.formatted(mask, position);
    }

    private long role(long mask, int position) throws Exception {
        return call(owner, "POST", server + "/roles", roleBody(mask, position), 201).get("roleId").asLong();
    }

    private String assignment(long roleId) {
        return server + "/members/" + memberId + "/roles/" + roleId;
    }

    @Test
    void categoryLifecycleAndParentScope() throws Exception {
        call(member, "POST", channels, CATEGORY, 403);
        long parent = call(owner, "POST", channels, CATEGORY, 201).get("id").asLong();
        String child = makeText(parent);
        String other = makeText(parent);
        assertEquals(1, call(member, "GET", other, null, 200).get("position").asInt());
        String rename = """
                {"name":"  renamed  "}
                """;
        call(member, "PATCH", child, rename, 403);
        assertEquals("renamed", call(owner, "PATCH", child, rename, 200).get("name").asString());
        call(owner, "PATCH", child, "{\"name\":\" \"}", 400);
        call(owner, "POST", channels, "{\"type\":\"TEXT\",\"name\":\"chat\"}", 400);
        String body = """
                {"name":"chat","type":"TEXT","parentId":%d}
                """;
        call(owner, "POST", channels, body.formatted(id(child)), 400);
        Long otherServer = servers.createServer(owner, new CreateServerRequest("Other", null)).id();
        call(owner, "POST", "/api/servers/" + otherServer + "/channels", body.formatted(parent), 404);
        call(owner, "DELETE", child, null, 204);
        call(owner, "GET", child, null, 404);
        call(owner, "DELETE", other, null, 204);
        call(owner, "DELETE", "/api/channels/" + parent, null, 204);
    }

    @Test
    void rolesCombineAndRevocationTakesEffectImmediately() throws Exception {
        long management = role(Permissions.MANAGE_CHANNELS, 2);
        long cosmetic = role(0, 1);
        call(owner, "PUT", assignment(management), null, 204);
        call(owner, "PUT", assignment(cosmetic), null, 204);
        call(owner, "PUT", assignment(cosmetic), null, 204);
        JsonNode list = call(owner, "GET", server + "/members", null, 200);
        assertEquals(2, list.size());
        for (JsonNode entry : list) {
            assertFalse(entry.has("roleId"));
            var ids = new java.util.HashSet<Long>();
            entry.get("roleIds").forEach(role -> ids.add(role.asLong()));
            if (entry.get("userId").asLong() == memberId) {
                assertEquals(java.util.Set.of(baseId, management, cosmetic), ids);
            } else {
                assertEquals(java.util.Set.of(baseId), ids);
            }
        }
        call(member, "GET", text, null, 200);
        call(member, "POST", channels, CATEGORY, 201);
        call(owner, "DELETE", assignment(management), null, 204);
        call(member, "POST", channels, CATEGORY, 403);
        call(owner, "PUT", server + "/roles/" + cosmetic, roleBody(Permissions.MANAGE_CHANNELS, 1), 200);
        call(member, "POST", channels, CATEGORY, 201);
        call(owner, "DELETE", server + "/roles/" + cosmetic, null, 204);
        call(member, "POST", channels, CATEGORY, 403);
        call(owner, "DELETE", assignment(baseId), null, 409);
        call(owner, "DELETE", server + "/roles/" + baseId, null, 409);
    }

    @Test
    void roleHierarchyAndServerBoundaries() throws Exception {
        long manager = role(Permissions.MANAGE_ROLES, 3);
        long higher = role(Permissions.ADMINISTRATOR, 4);
        long badge = role(0, 1);
        call(owner, "PUT", assignment(manager), null, 204);
        call(member, "POST", server + "/roles", roleBody(0, 2), 201);
        call(member, "POST", server + "/roles", roleBody(0, 3), 403);
        call(member, "POST", server + "/roles", roleBody(Permissions.MANAGE_CHANNELS, 1), 403);
        call(member, "PUT", assignment(badge), null, 403);
        call(member, "DELETE", server + "/roles/" + higher, null, 403);
        call(member, "PUT", server + "/roles/" + baseId, roleBody(0, 0), 403);
        call(owner, "POST", server + "/roles", roleBody(1L << 20, 1), 400);
        Long other = servers.createServer(owner, new CreateServerRequest("Other", null)).id();
        Long foreign = roles.findByServerIdOrderByPositionDescRoleIdAsc(other).get(0).getRoleId();
        call(owner, "PUT", assignment(foreign), null, 404);
        call(owner, "PUT", assignment(higher), null, 204);
        call(member, "POST", channels, CATEGORY, 201);
        call(member, "DELETE", server, null, 403);
    }

    @Test
    void messageRestEndpointsAreAbsent() throws Exception {
        call(owner, "GET", text + "/messages", null, 404);
        call(owner, "POST", text + "/messages", "{\"content\":\"hello\"}", 404);
    }

    @Test
    void messagesAreScopedPaginatedAndAuthorEdited() throws Exception {
        long channel = id(text);
        assertThrows(ServerAccessDeniedException.class, () -> chat.history(outsider, channel, null, 50));
        assertEquals(400, assertThrows(ResponseStatusException.class,
                () -> chat.send(owner, id(category), CONTENT)).getStatusCode().value());
        assertEquals(400, assertThrows(ResponseStatusException.class,
                () -> chat.send(member, channel, new MessageRequest(" "))).getStatusCode().value());
        assertEquals(400, assertThrows(ResponseStatusException.class,
                () -> chat.history(member, channel, null, 101)).getStatusCode().value());
        long first = chat.send(member, channel, CONTENT).id();
        long last = chat.send(owner, channel, CONTENT).id();
        assertEquals(last, chat.history(member, channel, null, 1).get(0).id());
        assertEquals(first, chat.history(member, channel, last, 1).get(0).id());
        long other = id(makeText(id(category)));
        assertEquals(404, assertThrows(ResponseStatusException.class,
                () -> chat.get(owner, other, first)).getStatusCode().value());
        MessageRequest edit = new MessageRequest("edited");
        assertThrows(ServerAccessDeniedException.class, () -> chat.edit(owner, channel, first, edit));
        assertThrows(ConstraintViolationException.class,
                () -> chat.edit(member, channel, first, new MessageRequest("a".repeat(2001))));
        chat.edit(member, channel, first, edit);
        var result = chat.get(owner, channel, first);
        assertEquals("edited", result.content());
        assertNotNull(result.editedAt());
        assertThrows(ServerAccessDeniedException.class, () -> chat.delete(member, channel, last));
        call(owner, "PUT", assignment(role(Permissions.MANAGE_MESSAGES, 1)), null, 204);
        chat.delete(member, channel, last);
        chat.delete(member, channel, first);
        assertEquals(404, assertThrows(ResponseStatusException.class,
                () -> chat.get(member, channel, first)).getStatusCode().value());
    }

    @Test
    void deletingChannelOrServerCleansUpMessagesAndAssignments() throws Exception {
        call(owner, "PUT", assignment(role(0, 1)), null, 204);
        long first = chat.send(member, id(text), CONTENT).id();
        call(owner, "DELETE", text, null, 204);
        assertFalse(messages.existsById(first));
        long second = chat.send(member, id(makeText(id(category))), CONTENT).id();
        call(owner, "DELETE", server, null, 204);
        assertFalse(messages.existsById(second));
        call(member, "GET", channels, null, 404);
    }

    @Test
    void categoryVisibilityAndReadOnlyChat() throws Exception {
        long vip = role(0, 2);
        String rule = category + "/permissions/";
        String denyView = "{\"deny\":1,\"allow\":0}";
        String allowView = "{\"deny\":0,\"allow\":1}";
        call(member, "PUT", rule + baseId, denyView, 403);
        call(owner, "PUT", rule + baseId, denyView, 200);
        call(owner, "PUT", rule + vip, allowView, 200);
        assertEquals(2, call(owner, "GET", category + "/permissions", null, 200).size());
        assertEquals(0, call(member, "GET", channels, null, 200).size());
        call(member, "GET", text, null, 403);
        assertThrows(ServerAccessDeniedException.class, () -> chat.history(member, id(text), null, 50));
        assertThrows(ServerAccessDeniedException.class, () -> chat.send(member, id(text), CONTENT));
        call(owner, "PUT", assignment(vip), null, 204);
        assertEquals(3, call(member, "GET", channels, null, 200).size());
        chat.send(member, id(text), CONTENT);
        String local = text + "/permissions/" + vip;
        call(owner, "PUT", local, "{\"deny\":2,\"allow\":0}", 200);
        assertEquals(1, chat.history(member, id(text), null, 50).size());
        assertThrows(ServerAccessDeniedException.class, () -> chat.send(member, id(text), CONTENT));
        call(owner, "PUT", local, "{\"deny\":2,\"allow\":2}", 400);
        call(owner, "PUT", local, "{\"deny\":0,\"allow\":2048}", 400);
        call(owner, "DELETE", local, null, 204);
        chat.send(member, id(text), CONTENT);
        call(owner, "DELETE", server + "/roles/" + vip, null, 204);
        call(member, "GET", text, null, 403);
        call(owner, "DELETE", server, null, 204);
    }

    @Test
    void rolesWithChannelGrantsCannotBeDelegatedByAManager() throws Exception {
        long manager = role(Permissions.MANAGE_ROLES, 3);
        long badge = role(0, 1);
        call(owner, "PUT", assignment(manager), null, 204);
        Long other = users.findByUsername(outsider).orElseThrow().getId();
        members.save(new ServerMember(serverId, other, baseId));
        String grant = server + "/members/" + other + "/roles/" + badge;
        call(member, "PUT", grant, null, 204);
        call(member, "DELETE", grant, null, 204);
        call(owner, "PUT", text + "/permissions/" + badge, "{\"allow\":1,\"deny\":0}", 200);
        call(member, "PUT", grant, null, 403);
        call(owner, "PUT", grant, null, 204);
    }

    @Test
    void removingSendPermissionKeepsHistoryButBlocksEdits() throws Exception {
        long channel = id(text);
        long message = chat.send(member, channel, CONTENT).id();
        call(owner, "PUT", server + "/roles/" + baseId, roleBody(Permissions.VIEW_CHANNEL, 0), 200);
        assertEquals(1, chat.history(member, channel, null, 50).size());
        assertThrows(ServerAccessDeniedException.class, () -> chat.edit(member, channel, message, CONTENT));
        assertThrows(ServerAccessDeniedException.class, () -> chat.send(member, channel, CONTENT));
        chat.delete(member, channel, message);
        call(owner, "PUT", assignment(role(Permissions.SEND_MESSAGES, 1)), null, 204);
        chat.send(member, channel, CONTENT);
    }

    @Test
    void permanentBanRemovesMembershipAndUnbanOnlyDeletesTheMatchingBan() throws Exception {
        var id = new ServerMemberId(serverId, memberId);
        String ban = server + "/bans/" + memberId;
        call(owner, "PUT", ban, null, 204);
        call(owner, "PUT", ban, null, 204);
        assertTrue(bans.existsById(id));
        assertFalse(members.existsById(id));
        call(member, "GET", text, null, 403);
        call(member, "DELETE", ban, null, 403);
        Long other = servers.createServer(owner, new CreateServerRequest("Other", null)).id();
        call(owner, "DELETE", "/api/servers/" + other + "/bans/" + memberId, null, 204);
        assertTrue(bans.existsById(id));
        call(owner, "DELETE", ban, null, 204);
        assertFalse(bans.existsById(id));
        assertFalse(members.existsById(id));
    }

    @Test
    void banRequiresPermissionAndHigherRole() throws Exception {
        Long otherId = users.findByUsername(outsider).orElseThrow().getId();
        members.save(new ServerMember(serverId, otherId, baseId));
        String ban = server + "/bans/" + otherId;
        call(member, "PUT", ban, null, 403);
        long mod = role(Permissions.BAN_MEMBERS, 2);
        call(owner, "PUT", assignment(mod), null, 204);
        call(member, "PUT", server + "/bans/" + memberId, null, 403);
        call(member, "PUT", server + "/bans/" + users.findByUsername(owner).orElseThrow().getId(), null, 403);
        String grant = server + "/members/" + otherId + "/roles/" + mod;
        call(owner, "PUT", grant, null, 204);
        call(member, "PUT", ban, null, 403);
        call(owner, "DELETE", grant, null, 204);
        call(member, "PUT", ban, null, 204);
        call(owner, "DELETE", server, null, 204);
        assertFalse(bans.existsById(new ServerMemberId(serverId, otherId)));
    }
}
