package com.example.discord.channel;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.util.Objects;

@Entity
@Table(name = "channels")
public class Channel {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long serverId;

    private Long parentId; // == null if ChannelType == CATEGORY

    @Column(nullable = false)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private ChannelType type;

    @Column(nullable = false)
    private int position; // when arranging rows or categories

    protected Channel() {
    }

    public Channel(Long serverId, Long parentId, String name, ChannelType type, int position) {
        this.type = Objects.requireNonNull(type, "type");
        if ((type == ChannelType.CATEGORY) != (parentId == null)) {
            throw new IllegalArgumentException("invalid parent id");
        }
        this.serverId = Objects.requireNonNull(serverId, "serverId");
        this.parentId = parentId;
        rename(name);
        this.position = position;
    }

    public void rename(String name) {
        if (name == null || name.isBlank() || name.length() > 100) {
            throw new IllegalArgumentException("Invalid channel name");
        }
        this.name = name.strip();
    }

    public Long getId() {
        return id;
    }

    public Long getServerId() {
        return serverId;
    }

    public Long getParentId() {
        return parentId;
    }

    public String getName() {
        return name;
    }

    public ChannelType getType() {
        return type;
    }

    public int getPosition() {
        return position;
    }
}
