package com.example.discord.channel;

import com.example.discord.channel.dto.ChannelResponse;
import com.example.discord.channel.dto.CreateChannelRequest;
import com.example.discord.channel.dto.UpdateChannelRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api")
public class ChannelController {
    private final ChannelService channelService;

    public ChannelController(ChannelService channelService) {
        this.channelService = channelService;
    }

    @GetMapping("/servers/{serverId}/channels")
    public List<ChannelResponse> getChannels(@AuthenticationPrincipal Jwt jwt, @PathVariable Long serverId) {
        return channelService.getChannels(jwt.getSubject(), serverId);
    }

    @PostMapping("/servers/{serverId}/channels")
    @ResponseStatus(HttpStatus.CREATED)
    public ChannelResponse createChannel(@AuthenticationPrincipal Jwt jwt, @PathVariable Long serverId,
                                         @Valid @RequestBody CreateChannelRequest request) {
        return channelService.createChannel(jwt.getSubject(), serverId, request);
    }

    @GetMapping("/channels/{id}")
    public ChannelResponse getChannel(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) {
        return channelService.getChannel(jwt.getSubject(), id);
    }

    @PatchMapping("/channels/{id}")
    public ChannelResponse renameChannel(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id,
                                         @Valid @RequestBody UpdateChannelRequest request) {
        return channelService.renameChannel(jwt.getSubject(), id, request);
    }

    @DeleteMapping("/channels/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteChannel(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) {
        channelService.deleteChannel(jwt.getSubject(), id);
    }
}
