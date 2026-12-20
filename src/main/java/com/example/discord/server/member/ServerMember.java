package com.example.discord.server.member;

import com.example.discord.user.AppUser;
import jakarta.persistence.CollectionTable;
import jakarta.persistence.Column;
import jakarta.persistence.ElementCollection;
import jakarta.persistence.JoinColumn;
import org.hibernate.annotations.Fetch;
import org.hibernate.annotations.FetchMode;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

import java.time.Instant;
import java.util.Objects;
import java.util.HashSet;
import java.util.Set;

@Entity
@Table(name = "server_members")
public class ServerMember {
    @EmbeddedId
    private ServerMemberId id;

    private String nickname;

    @ElementCollection
    @CollectionTable(name = "server_member_roles", joinColumns = {
            @JoinColumn(name = "server_id", referencedColumnName = "server_id"),
            @JoinColumn(name = "user_id", referencedColumnName = "user_id")
    })
    @Column(name = "role_id", nullable = false)
    @Fetch(FetchMode.SUBSELECT)
    private Set<Long> roleIds = new HashSet<>();

    @Column(nullable = false, updatable = false)
    private Instant joinedAt;

    protected ServerMember() {
    }

    public ServerMember(Long serverId, Long userId, Long defaultRoleId) {
        this(serverId, userId, null, defaultRoleId, Instant.now());
    }

    public ServerMember(Long serverId, Long userId, String nickname, Long defaultRoleId, Instant joinedAt) {
        this.id = new ServerMemberId(serverId, userId);
        this.nickname = nickname;
        assignRole(defaultRoleId);
        this.joinedAt = Objects.requireNonNull(joinedAt, "joinedAt");
    }

    public String getDisplayName(AppUser user) {
        return displayNameOr(user.getUsername());
    }

    public String displayNameOr(String username) {
        return nickname != null && !nickname.isBlank() ? nickname : username;
    }

    public ServerMemberId getId() {
        return id;
    }

    public Long getServerId() {
        return id.serverId();
    }

    public Long getUserId() {
        return id.userId();
    }

    public String getNickname() {
        return nickname;
    }

    public void changeNickname(String nickname) {
        this.nickname = nickname == null || nickname.isBlank() ? null : nickname.strip();
    }

    public Set<Long> getRoleIds() {
        return Set.copyOf(roleIds);
    }

    public void assignRole(Long roleId) {
        roleIds.add(Objects.requireNonNull(roleId, "roleId"));
    }

    public void revokeRole(Long roleId) {
        roleIds.remove(roleId);
    }

    public Instant getJoinedAt() {
        return joinedAt;
    }
}
