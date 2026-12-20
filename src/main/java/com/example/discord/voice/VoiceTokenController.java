package com.example.discord.voice;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/channels/{id}/voice-token")
public class VoiceTokenController {
    private final VoiceTokenService voiceTokenService;

    public VoiceTokenController(VoiceTokenService voiceTokenService) {
        this.voiceTokenService = voiceTokenService;
    }

    @PostMapping
    public VoiceTokenResponse createVoiceToken(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) {
        return voiceTokenService.issueToken(jwt.getSubject(), id);
    }
}
