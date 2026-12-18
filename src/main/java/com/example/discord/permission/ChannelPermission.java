package com.example.discord.permission;

import com.example.discord.channel.Channel;
import com.example.discord.server.role.ServerRole;
import jakarta.persistence.*;
import org.hibernate.annotations.OnDelete;
import org.hibernate.annotations.OnDeleteAction;

@Entity
@Table(name = "channel_permission_overwrites",
        uniqueConstraints = @UniqueConstraint(columnNames = {"channel_id", "role_id"}))
public class ChannelPermission {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "channel_id", updatable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    private Channel channel;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "role_id", updatable = false)
    @OnDelete(action = OnDeleteAction.CASCADE)
    private ServerRole role;

    @Column(name = "allow_mask", nullable = false)
    private long allow;

    @Column(name = "deny_mask", nullable = false)
    private long deny;

    protected ChannelPermission() {}

    public ChannelPermission(Channel channel, ServerRole role) {
        this.channel = channel;
        this.role = role;
    }

    public void setMasks(long allow, long deny) {
        this.allow = allow;
        this.deny = deny;
    }

    public Long getChannelId() { return channel.getId(); }
    public Long getRoleId() { return role.getRoleId(); }
    public long getAllow() { return allow; }
    public long getDeny() { return deny; }
}
