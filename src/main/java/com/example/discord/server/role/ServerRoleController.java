package com.example.discord.server.role;

import com.example.discord.server.role.dto.RoleRequest;
import com.example.discord.server.role.dto.RoleResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/servers/{serverId}")
public class ServerRoleController {
    private final ServerRoleService roles;

    public ServerRoleController(ServerRoleService roles) {
        this.roles = roles;
    }

    @GetMapping("/roles")
    public List<RoleResponse> list(@AuthenticationPrincipal Jwt jwt, @PathVariable Long serverId) {
        return roles.list(jwt.getSubject(), serverId);
    }

    @PostMapping("/roles")
    @ResponseStatus(HttpStatus.CREATED)
    public RoleResponse create(@AuthenticationPrincipal Jwt jwt, @PathVariable Long serverId,
                               @Valid @RequestBody RoleRequest request) {
        return roles.create(jwt.getSubject(), serverId, request);
    }

    @PutMapping("/roles/{roleId}")
    public RoleResponse replace(@AuthenticationPrincipal Jwt jwt, @PathVariable Long serverId,
                                @PathVariable Long roleId, @Valid @RequestBody RoleRequest request) {
        return roles.replace(jwt.getSubject(), serverId, roleId, request);
    }

    @DeleteMapping("/roles/{roleId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal Jwt jwt, @PathVariable Long serverId, @PathVariable Long roleId) {
        roles.delete(jwt.getSubject(), serverId, roleId);
    }

    @PutMapping("/members/{userId}/roles/{roleId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void assign(@AuthenticationPrincipal Jwt jwt, @PathVariable Long serverId,
                       @PathVariable Long userId, @PathVariable Long roleId) {
        roles.setAssigned(jwt.getSubject(), serverId, userId, roleId, true);
    }

    @DeleteMapping("/members/{userId}/roles/{roleId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void revoke(@AuthenticationPrincipal Jwt jwt, @PathVariable Long serverId,
                       @PathVariable Long userId, @PathVariable Long roleId) {
        roles.setAssigned(jwt.getSubject(), serverId, userId, roleId, false);
    }
}
