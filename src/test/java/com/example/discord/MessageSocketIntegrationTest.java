package com.example.discord;

import com.example.discord.auth.jwt.JwtProperties;
import com.example.discord.auth.jwt.JwtService;
import com.example.discord.channel.ChannelPermissionService;
import com.example.discord.channel.ChannelRepo;
import com.example.discord.channel.ChannelService;
import com.example.discord.channel.ChannelType;
import com.example.discord.channel.dto.ChannelPermissionRequest;
import com.example.discord.channel.dto.ChannelResponse;
import com.example.discord.channel.dto.CreateChannelRequest;
import com.example.discord.message.MessageRepo;
import com.example.discord.permission.Permissions;
import com.example.discord.server.ServerService;
import com.example.discord.server.dto.CreateServerRequest;
import com.example.discord.server.member.ServerMember;
import com.example.discord.server.member.ServerMemberRepo;
import com.example.discord.server.member.ServerMemberService;
import com.example.discord.server.role.ServerRoleRepo;
import com.example.discord.user.AppUser;
import com.example.discord.user.Role;
import com.example.discord.user.UserRepo;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.WebSocket;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.*;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {"server.address=127.0.0.1", "spring.datasource.url=jdbc:h2:mem:socket;MODE=MySQL"})
class MessageSocketIntegrationTest {
    @Value("${local.server.port}") int port;
    @Autowired ObjectMapper json;
    @Autowired JwtService tokens;
    @Autowired JwtEncoder encoder;
    @Autowired JwtProperties jwtProperties;
    @Autowired ChannelService channelService;
    @Autowired ServerService servers;
    @Autowired UserRepo users;
    @Autowired ServerMemberRepo members;
    @Autowired ServerMemberService memberService;
    @Autowired ServerRoleRepo roles;
    @Autowired ChannelRepo channels;
    @Autowired ChannelPermissionService permissions;
    @Autowired MessageRepo messages;

    private final HttpClient http = HttpClient.newHttpClient();
    private final List<Client> clients = new ArrayList<>();
    private String owner, member;
    private long textId, categoryId, baseRole;

    @BeforeEach
    void setup() {
        owner = user().getUsername();
        AppUser second = user();
        second.setAvatarUrl("https://cdn.example.org/avatar-second.png");
        users.save(second);
        member = second.getUsername();
        Long serverId = servers.createServer(owner, new CreateServerRequest("Socket test", null)).id();
        baseRole = roles.findByServerIdOrderByPositionDescRoleIdAsc(serverId).get(0).getRoleId();
        members.save(new ServerMember(serverId, second.getId(), baseRole));
        ChannelResponse text = channels.findByServerIdOrderByPositionAscIdAsc(serverId).stream()
                .filter(c -> c.type() == ChannelType.TEXT).findFirst().orElseThrow();
        textId = text.id();
        categoryId = text.parentId();
    }

    private AppUser user() {
        String name = UUID.randomUUID().toString();
        return users.save(new AppUser(name, name + "@example.org", "unused", Role.USER));
    }

    @AfterEach
    void disconnect() {
        clients.forEach(c -> c.socket.abort());
    }

    private Client connect(String username) throws Exception {
        Client client = new Client();
        client.authenticate(username, textId);
        assertEquals(textId, client.next("CONNECTED").get("channelId").asLong());
        return client;
    }

    @Test
    void broadcastsMutationsAndKeepsHistoryPrivate() throws Exception {
        Client a = connect(owner);
        Client b = connect(member);
        b.send(Map.of("type", "SEND", "content", "Xin chào", "username", owner));
        JsonNode created = a.next("MESSAGE_CREATED");
        assertEquals(created, b.next("MESSAGE_CREATED"));
        assertEquals(member, created.get("username").asString());
        assertEquals("https://cdn.example.org/avatar-second.png", created.get("avatarUrl").asString());
        long id = created.get("id").asLong();
        assertTrue(messages.existsById(id));
        a.send(Map.of("type", "HISTORY", "limit", 1));
        JsonNode historyEntry = a.next("HISTORY").get(0);
        assertEquals(id, historyEntry.get("id").asLong());
        assertEquals("https://cdn.example.org/avatar-second.png", historyEntry.get("avatarUrl").asString());
        a.send(Map.of("type", "EDIT", "messageId", id, "content", "forged"));
        a.error(403);
        b.send(Map.of("type", "EDIT", "messageId", id, "content", "edited"));
        JsonNode updated = b.next("MESSAGE_UPDATED");
        assertEquals("edited", updated.get("content").asString());
        assertEquals("https://cdn.example.org/avatar-second.png", updated.get("avatarUrl").asString());
        a.next("MESSAGE_UPDATED");
        b.send(Map.of("type", "GET", "messageId", id));
        JsonNode fetched = b.next("MESSAGE");
        assertEquals("edited", fetched.get("content").asString());
        assertEquals("https://cdn.example.org/avatar-second.png", fetched.get("avatarUrl").asString());

        // Even after the author leaves the server, history still includes their avatarUrl
        long serverId = channels.findById(textId).orElseThrow().getServerId();
        memberService.leave(member, serverId);
        a.send(Map.of("type", "HISTORY", "limit", 1));
        assertEquals("https://cdn.example.org/avatar-second.png", a.next("HISTORY").get(0).get("avatarUrl").asString());

        a.send(Map.of("type", "DELETE", "messageId", id));
        assertEquals(id, a.next("MESSAGE_DELETED").get("messageId").asLong());
        assertFalse(messages.existsById(id));
    }

    @Test
    void rejectsUnauthenticatedAndForbiddenSubscriptions() throws Exception {
        Client missing = new Client();
        missing.send(Map.of("type", "HISTORY"));
        missing.error(401);
        assertEquals(1008, missing.closed.get(5, TimeUnit.SECONDS));
        Client invalid = new Client();
        invalid.send(Map.of("type", "CONNECT", "channelId", textId, "token", "invalid"));
        invalid.error(401);
        Client outsider = new Client();
        outsider.authenticate(user().getUsername(), textId);
        outsider.error(403);
        Client category = new Client();
        category.authenticate(member, categoryId);
        category.error(400);
    }

    @Test
    void subscriptionsAreIsolatedEvenWhenTheSameUserCanViewBothChannels() throws Exception {
        long serverId = channels.findById(textId).orElseThrow().getServerId();
        long otherId = channelService.createChannel(owner, serverId,
                new CreateChannelRequest("other", ChannelType.TEXT, categoryId)).id();
        Client a = connect(owner);
        Client b = new Client();
        b.authenticate(owner, otherId);
        b.next("CONNECTED");
        a.send(Map.of("type", "SEND", "content", "first channel"));
        a.next("MESSAGE_CREATED");
        a.send(Map.of("type", "HISTORY"));
        a.next("HISTORY");
        b.send(Map.of("type", "HISTORY"));
        assertTrue(b.next("HISTORY").isEmpty());
    }

    @Test
    void supportsMessagingInForumChannels() throws Exception {
        long serverId = channels.findById(textId).orElseThrow().getServerId();
        long forumId = channelService.createChannel(owner, serverId,
                new CreateChannelRequest("ideas-forum", ChannelType.FORUM, categoryId)).id();
        Client c = new Client();
        c.authenticate(owner, forumId);
        assertEquals(forumId, c.next("CONNECTED").get("channelId").asLong());
        c.send(Map.of("type", "SEND", "content", "# Dark Mode Polish\nLet's refine shadows!"));
        JsonNode created = c.next("MESSAGE_CREATED");
        assertEquals(forumId, created.get("channelId").asLong());
        assertEquals("# Dark Mode Polish\nLet's refine shadows!", created.get("content").asString());
    }

    @Test
    void expiresConnectedSocketEvenWhenIdle() throws Exception {
        Client client = new Client();
        JwtService shortLived = new JwtService(encoder, new JwtProperties(
                jwtProperties.secret(), jwtProperties.issuer(), Duration.ofSeconds(3)));
        client.send(Map.of("type", "CONNECT", "channelId", textId,
                "token", shortLived.generateAccessToken(member, List.of("ROLE_USER"))));
        client.next("CONNECTED");
        assertEquals(1008, client.closed.get(7, TimeUnit.SECONDS));
    }

    @Test
    void validatesCommandsAndRechecksLivePermissions() throws Exception {
        Client a = connect(owner);
        Client b = connect(member);
        b.send(Map.of("type", "SEND", "content", " "));
        b.error(400);
        b.send(Map.of("type", "HISTORY", "limit", 101));
        b.error(400);
        b.send(Map.of("type", "SEND", "channelId", categoryId, "content", "wrong channel"));
        b.error(400);
        permissions.put(owner, textId, baseRole, new ChannelPermissionRequest(0L, Permissions.SEND_MESSAGES));
        b.send(Map.of("type", "SEND", "content", "blocked"));
        b.error(403);
        permissions.put(owner, categoryId, baseRole, new ChannelPermissionRequest(0L, Permissions.VIEW_CHANNEL));
        a.send(Map.of("type", "SEND", "content", "private"));
        a.next("MESSAGE_CREATED");
        assertEquals(1008, b.closed.get(5, TimeUnit.SECONDS));
        assertTrue(b.frames.isEmpty());
    }

    private class Client implements WebSocket.Listener {
        final BlockingQueue<String> frames = new LinkedBlockingQueue<>();
        final CompletableFuture<Integer> closed = new CompletableFuture<>();
        final StringBuilder buffer = new StringBuilder();
        final WebSocket socket;

        Client() throws Exception {
            socket = http.newWebSocketBuilder()
                    .buildAsync(URI.create("ws://127.0.0.1:" + port + "/ws/messages"), this)
                    .get(5, TimeUnit.SECONDS);
            clients.add(this);
        }

        void authenticate(String user, long channelId) {
            send(Map.of("type", "CONNECT", "channelId", channelId,
                    "token", tokens.generateAccessToken(user, List.of("ROLE_USER"))));
        }

        void send(Object data) {
            socket.sendText(json.writeValueAsString(data), true).join();
        }

        JsonNode next(String type) throws Exception {
            String frame = frames.poll(5, TimeUnit.SECONDS);
            assertNotNull(frame, "Missing event " + type);
            JsonNode event = json.readTree(frame);
            assertEquals(type, event.get("type").asString(), frame);
            return event.get("data");
        }

        void error(int code) throws Exception {
            assertEquals(code, next("ERROR").get("code").asInt());
        }

        @Override
        public CompletionStage<?> onText(WebSocket socket, CharSequence text, boolean last) {
            buffer.append(text);
            if (last) {
                frames.add(buffer.toString());
                buffer.setLength(0);
            }
            socket.request(1);
            return null;
        }

        @Override
        public CompletionStage<?> onClose(WebSocket socket, int status, String reason) {
            closed.complete(status);
            return null;
        }
    }
}
