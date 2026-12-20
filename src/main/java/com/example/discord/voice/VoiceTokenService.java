package com.example.discord.voice;

import com.example.discord.channel.Channel;
import com.example.discord.channel.ChannelAccessService;
import com.example.discord.channel.ChannelRepo;
import com.example.discord.channel.ChannelType;
import com.example.discord.permission.Permissions;
import com.example.discord.server.ServerAccessService.Access;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Date;
import java.util.Map;

@Service
public class VoiceTokenService {
    private static final Duration TOKEN_TTL = Duration.ofHours(2);

    private final ChannelRepo channels;
    private final ChannelAccessService channelAccess;
    private final LiveKitProperties props;

    public VoiceTokenService(ChannelRepo channels, ChannelAccessService channelAccess, LiveKitProperties props) {
        this.channels = channels;
        this.channelAccess = channelAccess;
        this.props = props;
    }

    @Transactional(readOnly = true)
    public VoiceTokenResponse issueToken(String username, Long channelId) {
        Channel channel = channels.findById(channelId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Channel not found"));

        if (channel.getType() != ChannelType.VOICE && channel.getType() != ChannelType.STAGE) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Voice token requires a VOICE or STAGE channel");
        }

        Access effective = channelAccess.requireView(username, channel);
        effective.require(Permissions.CONNECT);
        boolean canSpeak = Permissions.hasPermission(effective.permissions(), Permissions.SPEAK);

        String roomName = "channel-" + channel.getId();
        String secret = props.apiSecret();
        if (secret.getBytes(StandardCharsets.UTF_8).length < 32) {
            throw new IllegalStateException("LIVEKIT_API_SECRET must be at least 32 bytes for HS256");
        }
        SecretKey key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));

        Instant now = Instant.now();
        String token = Jwts.builder()
                .issuer(props.apiKey())
                .subject(username)
                .claim("name", username)
                .claim("video", Map.of(
                        "roomJoin", true,
                        "room", roomName,
                        "canPublish", canSpeak,
                        "canSubscribe", true
                ))
                .issuedAt(Date.from(now))
                .notBefore(Date.from(now))
                .expiration(Date.from(now.plus(TOKEN_TTL)))
                .signWith(key, Jwts.SIG.HS256)
                .compact();

        return new VoiceTokenResponse(token, props.url(), roomName, canSpeak);
    }
}
