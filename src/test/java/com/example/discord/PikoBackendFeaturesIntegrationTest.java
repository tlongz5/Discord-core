package com.example.discord;

import com.example.discord.auth.jwt.JwtService;
import com.example.discord.channel.ChannelPermissionService;
import com.example.discord.channel.ChannelRepo;
import com.example.discord.channel.ChannelType;
import com.example.discord.channel.dto.ChannelPermissionRequest;
import com.example.discord.channel.dto.ChannelResponse;
import com.example.discord.permission.Permissions;
import com.example.discord.server.ServerService;
import com.example.discord.server.dto.CreateServerRequest;
import com.example.discord.server.member.ServerMember;
import com.example.discord.server.member.ServerMemberRepo;
import com.example.discord.server.role.ServerRoleRepo;
import com.example.discord.upload.UploadClient;
import com.example.discord.upload.UploadResponse;
import com.example.discord.user.AppUser;
import com.example.discord.user.Role;
import com.example.discord.user.UserRepo;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.security.web.FilterChainProxy;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import javax.crypto.SecretKey;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.WebSocket;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.CompletionStage;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.multipart;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {"server.address=127.0.0.1", "spring.datasource.url=jdbc:h2:mem:pikofeatures;MODE=MySQL"})
class PikoBackendFeaturesIntegrationTest {
    @Value("${local.server.port}") int port;
    @Value("${livekit.api-secret}") String liveKitSecret;
    @Autowired WebApplicationContext context;
    @Autowired FilterChainProxy security;
    @Autowired UserRepo users;
    @Autowired ServerService servers;
    @Autowired ServerMemberRepo members;
    @Autowired ServerRoleRepo roles;
    @Autowired ChannelRepo channels;
    @Autowired ChannelPermissionService permissions;
    @Autowired JwtService jwt;
    @Autowired ObjectMapper mapper;

    @MockitoBean UploadClient uploadClient;

    private AppUser createUser() {
        String name = "u_" + UUID.randomUUID().toString().substring(0, 8);
        return users.save(new AppUser(name, name + "@example.org", "unused", Role.USER));
    }

    private String bearer(AppUser user) {
        return "Bearer " + jwt.generateAccessToken(user.getUsername(), List.of(Role.USER.authority()));
    }

    @Test
    void validatesPikoManifestIdsForUserAndServer() throws Exception {
        var mvc = MockMvcBuilders.webAppContextSetup(context).addFilters(security).build();
        AppUser user = createUser();
        String auth = bearer(user);

        // Valid piko avatar & decoration
        var res = mvc.perform(patch("/api/me").header("Authorization", auth)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"avatarUrl":"piko:mun","avatarDecorationUrl":"piko:reef"}
                                """))
                .andExpect(status().isOk()).andReturn().getResponse();
        JsonNode body = mapper.readTree(res.getContentAsByteArray());
        assertEquals("piko:mun", body.get("avatarUrl").asString());
        assertEquals("piko:reef", body.get("avatarDecorationUrl").asString());

        // Clear with null
        var cleared = mvc.perform(patch("/api/me").header("Authorization", auth)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"avatarDecorationUrl":null}
                                """))
                .andExpect(status().isOk()).andReturn().getResponse();
        assertTrue(mapper.readTree(cleared.getContentAsByteArray()).get("avatarDecorationUrl").isNull());

        // Invalid piko IDs
        mvc.perform(patch("/api/me").header("Authorization", auth)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"avatarUrl":"piko:does-not-exist"}
                                """))
                .andExpect(status().isBadRequest());
        mvc.perform(patch("/api/me").header("Authorization", auth)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"avatarDecorationUrl":"piko:mun"}
                                """))
                .andExpect(status().isBadRequest());

        // Server icon allows piko avatar or icon, rejects invalid
        mvc.perform(post("/api/server/create").header("Authorization", auth)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Piko Lounge","iconUrl":"piko:sparkles"}
                                """))
                .andExpect(status().isCreated());
        mvc.perform(post("/api/server/create").header("Authorization", auth)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Bad Space","iconUrl":"piko:unknown_xyz"}
                                """))
                .andExpect(status().isBadRequest());
    }

    @Test
    void uploadEndpointValidatesImageAndReturnsCloudinaryPayload() throws Exception {
        var mvc = MockMvcBuilders.webAppContextSetup(context).addFilters(security).build();
        AppUser user = createUser();
        String auth = bearer(user);

        when(uploadClient.uploadImage(any(), anyString(), anyString()))
                .thenReturn(new UploadResponse("https://res.cloudinary.com/demo/image/upload/v1/piko_uploads/pic.png", "piko_uploads/pic"));

        MockMultipartFile validPng = new MockMultipartFile("file", "pic.png", "image/png", new byte[]{1, 2, 3, 4});
        var res = mvc.perform(multipart("/api/uploads").file(validPng).header("Authorization", auth))
                .andExpect(status().isCreated()).andReturn().getResponse();
        JsonNode json = mapper.readTree(res.getContentAsByteArray());
        assertEquals("https://res.cloudinary.com/demo/image/upload/v1/piko_uploads/pic.png", json.get("url").asString());
        assertEquals("piko_uploads/pic", json.get("publicId").asString());

        MockMultipartFile badType = new MockMultipartFile("file", "evil.txt", "text/plain", "hello".getBytes());
        mvc.perform(multipart("/api/uploads").file(badType).header("Authorization", auth))
                .andExpect(status().isBadRequest());

        MockMultipartFile empty = new MockMultipartFile("file", "empty.png", "image/png", new byte[0]);
        mvc.perform(multipart("/api/uploads").file(empty).header("Authorization", auth))
                .andExpect(status().isBadRequest());
    }

    @Test
    void voiceTokenEnforcesChannelTypeAndConnectSpeakPermissions() throws Exception {
        var mvc = MockMvcBuilders.webAppContextSetup(context).addFilters(security).build();
        AppUser owner = createUser();
        AppUser member = createUser();
        Long serverId = servers.createServer(owner.getUsername(), new CreateServerRequest("Voice Space", "piko:luna")).id();
        Long baseRole = roles.findByServerIdOrderByPositionDescRoleIdAsc(serverId).get(0).getRoleId();
        members.save(new ServerMember(serverId, member.getId(), baseRole));

        List<ChannelResponse> list = channels.findByServerIdOrderByPositionAscIdAsc(serverId);
        Long textId = list.stream().filter(c -> c.type() == ChannelType.TEXT).findFirst().orElseThrow().id();
        Long voiceId = list.stream().filter(c -> c.type() == ChannelType.VOICE).findFirst().orElseThrow().id();

        // TEXT channel rejected
        mvc.perform(post("/api/channels/" + textId + "/voice-token").header("Authorization", bearer(owner)))
                .andExpect(status().isBadRequest());

        // Member with CONNECT + SPEAK
        var res = mvc.perform(post("/api/channels/" + voiceId + "/voice-token").header("Authorization", bearer(member)))
                .andExpect(status().isOk()).andReturn().getResponse();
        JsonNode json = mapper.readTree(res.getContentAsByteArray());
        assertEquals("channel-" + voiceId, json.get("roomName").asString());
        assertTrue(json.get("canSpeak").asBoolean());

        SecretKey key = Keys.hmacShaKeyFor(liveKitSecret.getBytes(StandardCharsets.UTF_8));
        Claims claims = Jwts.parser().verifyWith(key).build().parseSignedClaims(json.get("token").asString()).getPayload();
        assertEquals(member.getUsername(), claims.getSubject());
        @SuppressWarnings("unchecked")
        Map<String, Object> video = (Map<String, Object>) claims.get("video");
        assertEquals(Boolean.TRUE, video.get("roomJoin"));
        assertEquals(Boolean.TRUE, video.get("canPublish"));
        assertEquals("channel-" + voiceId, video.get("room"));

        // Deny SPEAK -> canSpeak=false, canPublish=false
        permissions.put(owner.getUsername(), voiceId, baseRole, new ChannelPermissionRequest(0L, Permissions.SPEAK));
        var mutedRes = mvc.perform(post("/api/channels/" + voiceId + "/voice-token").header("Authorization", bearer(member)))
                .andExpect(status().isOk()).andReturn().getResponse();
        assertFalse(mapper.readTree(mutedRes.getContentAsByteArray()).get("canSpeak").asBoolean());

        // Deny CONNECT -> 403
        permissions.put(owner.getUsername(), voiceId, baseRole, new ChannelPermissionRequest(0L, Permissions.CONNECT));
        mvc.perform(post("/api/channels/" + voiceId + "/voice-token").header("Authorization", bearer(member)))
                .andExpect(status().isForbidden());
    }

    @Test
    void websocketSupportsAttachmentsAndAvatarDecorationAndChecksAttachFiles() throws Exception {
        AppUser owner = createUser();
        AppUser member = createUser();
        member.setAvatarUrl("piko:mun");
        member.setAvatarDecorationUrl("piko:reef");
        users.save(member);
        Long serverId = servers.createServer(owner.getUsername(), new CreateServerRequest("WS Attach", null)).id();
        Long baseRole = roles.findByServerIdOrderByPositionDescRoleIdAsc(serverId).get(0).getRoleId();
        members.save(new ServerMember(serverId, member.getId(), baseRole));
        Long textId = channels.findByServerIdOrderByPositionAscIdAsc(serverId).stream()
                .filter(c -> c.type() == ChannelType.TEXT).findFirst().orElseThrow().id();

        BlockingQueue<String> frames = new LinkedBlockingQueue<>();
        StringBuilder buf = new StringBuilder();
        WebSocket ws = HttpClient.newHttpClient().newWebSocketBuilder()
                .buildAsync(URI.create("ws://127.0.0.1:" + port + "/ws/messages"), new WebSocket.Listener() {
                    @Override
                    public CompletionStage<?> onText(WebSocket webSocket, CharSequence data, boolean last) {
                        buf.append(data);
                        if (last) {
                            frames.add(buf.toString());
                            buf.setLength(0);
                        }
                        webSocket.request(1);
                        return null;
                    }
                }).get(5, TimeUnit.SECONDS);

        try {
            ws.sendText(mapper.writeValueAsString(Map.of(
                    "type", "CONNECT",
                    "channelId", textId,
                    "token", jwt.generateAccessToken(member.getUsername(), List.of("ROLE_USER"))
            )), true).join();
            assertEquals("CONNECTED", mapper.readTree(frames.poll(5, TimeUnit.SECONDS)).get("type").asString());

            // Send attachment-only message (empty content)
            ws.sendText(mapper.writeValueAsString(Map.of(
                    "type", "SEND",
                    "content", "",
                    "attachmentUrl", "https://res.cloudinary.com/demo/image/upload/pic.png"
            )), true).join();
            JsonNode event = mapper.readTree(frames.poll(5, TimeUnit.SECONDS));
            assertEquals("MESSAGE_CREATED", event.get("type").asString());
            JsonNode data = event.get("data");
            assertEquals("piko:mun", data.get("avatarUrl").asString());
            assertEquals("piko:reef", data.get("avatarDecorationUrl").asString());
            assertEquals("https://res.cloudinary.com/demo/image/upload/pic.png", data.get("attachmentUrl").asString());

            // Deny ATTACH_FILES -> 403
            permissions.put(owner.getUsername(), textId, baseRole, new ChannelPermissionRequest(0L, Permissions.ATTACH_FILES));
            ws.sendText(mapper.writeValueAsString(Map.of(
                    "type", "SEND",
                    "content", "with file",
                    "attachmentUrl", "https://res.cloudinary.com/demo/image/upload/pic2.png"
            )), true).join();
            JsonNode err = mapper.readTree(frames.poll(5, TimeUnit.SECONDS));
            assertEquals("ERROR", err.get("type").asString());
            assertEquals(403, err.get("data").get("code").asInt());
        } finally {
            ws.abort();
        }
    }

    @Test
    void corsAllowsElectronAppProtocolAndRejectsUnknownOrigin() throws Exception {
        var mvc = MockMvcBuilders.webAppContextSetup(context).addFilters(security).build();
        mvc.perform(options("/api/me").header("Origin", "app://piko")
                        .header("Access-Control-Request-Method", "GET"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "app://piko"));
        mvc.perform(options("/api/me").header("Origin", "https://evil.example")
                        .header("Access-Control-Request-Method", "GET"))
                .andExpect(status().isForbidden());
    }
}
