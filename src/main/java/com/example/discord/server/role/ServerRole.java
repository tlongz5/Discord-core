package com.example.discord.server.role;

import com.example.discord.permission.Permissions;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.util.Objects;

@Entity
@Table(name = "server_roles")
public class ServerRole {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long roleId;

    @Column(nullable = false, updatable = false)
    private Long serverId;

    @Column(nullable = false)
    private String name; // Member, VIP, Moderator, Admin, Owner

    private Integer colorHex;

    @Column(nullable = false)
    private long permissions;

    @Column(nullable = false)
    private int position; // save grade

    protected ServerRole() {
    }

    public ServerRole(Long serverId, String name, Integer colorHex, long permissions, int position) {
        this.serverId = Objects.requireNonNull(serverId, "serverId");
        if (name == null || name.isBlank()) {
            throw new IllegalArgumentException("Role name must not be blank");
        }
        if (position < 0) {
            throw new IllegalArgumentException("Role position must not be negative");
        }
        this.name = name.strip();
        this.colorHex = colorHex;
        this.permissions = permissions;
        this.position = position;
    }

    public static ServerRole defaultMember(Long serverId) {
        return new ServerRole(serverId, "Member", null, Permissions.DEFAULT_MEMBER_PERMISSIONS, 0);
    }

    void update(String name, Integer colorHex, long permissions, int position) {
        this.name = name.strip();
        this.colorHex = colorHex;
        this.permissions = permissions;
        this.position = position;
    }

    public boolean isDefaultRole() {
        return position == 0;
    }

    public Long getRoleId() {
        return roleId;
    }

    public Long getServerId() {
        return serverId;
    }

    public String getName() {
        return name;
    }

    public Integer getColorHex() {
        return colorHex;
    }

    public long getPermissions() {
        return permissions;
    }

    public int getPosition() {
        return position;
    }
}
