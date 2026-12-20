package com.example.discord;

import com.example.discord.auth.jwt.JwtService;
import com.example.discord.user.AppUser;
import com.example.discord.user.Role;
import com.example.discord.user.UserRepo;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.web.FilterChainProxy;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.context.WebApplicationContext;
import tools.jackson.databind.ObjectMapper;

import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "app.frontend-origins=http://localhost:5173")
class UserProfileIntegrationTest {
    @Autowired WebApplicationContext context;
    @Autowired FilterChainProxy security;
    @Autowired UserRepo users;
    @Autowired JwtService jwt;
    @Autowired ObjectMapper mapper;

    @Test
    void onlyConfiguredFrontendPassesPreflightAndProtectedRequestsStillNeedJwt() throws Exception {
        var mvc = MockMvcBuilders.webAppContextSetup(context).addFilters(security).build();
        String origin = "http://localhost:5173";
        mvc.perform(options("/api/me").header("Origin", origin)
                        .header("Access-Control-Request-Method", "PATCH")
                        .header("Access-Control-Request-Headers", "authorization,content-type"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", origin));
        mvc.perform(options("/api/me").header("Origin", "https://other.invalid")
                        .header("Access-Control-Request-Method", "GET"))
                .andExpect(status().isForbidden())
                .andExpect(header().doesNotExist("Access-Control-Allow-Origin"));
        mvc.perform(get("/api/me").header("Origin", origin))
                .andExpect(status().isUnauthorized())
                .andExpect(header().string("Access-Control-Allow-Origin", origin));
    }

    @Test
    void avatarUpdateAndProfileReturnTheSameUserFields() throws Exception {
        var mvc = MockMvcBuilders.webAppContextSetup(context).addFilters(security).build();
        String name = UUID.randomUUID().toString();
        AppUser user = new AppUser(name, name + "@example.org", "unused", Role.USER);
        user.setAvatarDecorationUrl("https://example.org/frame.png");
        users.save(user);
        String token = "Bearer " + jwt.generateAccessToken(name, List.of(Role.USER.authority()));

        var updated = mvc.perform(patch("/api/me").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"avatarUrl":"https://example.org/avatar.png"}
                                """))
                .andExpect(status().isOk()).andReturn().getResponse();
        var profile = mvc.perform(get("/api/me").header("Authorization", token))
                .andExpect(status().isOk()).andReturn().getResponse();

        var expected = mapper.readTree("""
                {
                  "id": %d,
                  "username": "%s",
                  "email": "%s",
                  "role": "USER",
                  "avatarUrl": "https://example.org/avatar.png",
                  "avatarDecorationUrl": "https://example.org/frame.png"
                }
                """.formatted(user.getId(), name, user.getEmail()));
        assertEquals(expected, mapper.readTree(updated.getContentAsByteArray()));
        assertEquals(expected, mapper.readTree(profile.getContentAsByteArray()));
    }
}
