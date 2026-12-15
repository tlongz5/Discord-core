package com.example.discord.server;

import com.example.discord.server.dto.CreateServerRequest;
import com.example.discord.server.dto.ServerResponse;
import com.example.discord.server.dto.UpdateServerRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api")
public class ServerController {
    private final ServerService serverService;

    public ServerController(ServerService serverService) {
        this.serverService = serverService;
    }

    @PostMapping("/server/create")
    public ResponseEntity<ServerResponse> createServer(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody CreateServerRequest request
    ) {
        ServerResponse response = serverService.createServer(jwt.getSubject(), request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/servers")
    public List<ServerResponse> getServers(@AuthenticationPrincipal Jwt jwt) {
        return serverService.getServers(jwt.getSubject());
    }

    @GetMapping("/servers/{id}")
    public ServerResponse getServer(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) {
        return serverService.getServer(jwt.getSubject(), id);
    }

    @PatchMapping("/servers/{id}")
    public ServerResponse updateServer(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable Long id,
            @Valid @RequestBody UpdateServerRequest request
    ) {
        return serverService.updateServer(jwt.getSubject(), id, request);
    }

    @DeleteMapping("/servers/{id}")
    public ResponseEntity<Void> deleteServer(@AuthenticationPrincipal Jwt jwt, @PathVariable Long id) {
        serverService.deleteServer(jwt.getSubject(), id);
        return ResponseEntity.noContent().build();
    }
}
