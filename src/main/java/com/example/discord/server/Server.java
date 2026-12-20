package com.example.discord.server;

import jakarta.persistence.*;

import java.time.Instant;

@Entity
@Table( name = "servers")
public class Server {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    @Column(length = 2048)
    private String iconUrl;

    @Column(nullable = false)
    private Long ownerId;

    @Column(nullable = false)
    private Instant createdAt;
    public Server() {
    }

    public Server(String name, String iconUrl, Long ownerId) {
        this.name = name;
        this.iconUrl = iconUrl;
        this.ownerId = ownerId;
        this.createdAt = Instant.now();
    }

    public boolean isOwner(Long userId) {
        return ownerId.equals(userId);
    }

    public void rename(String name) {
        this.name = name;
    }

    public void changeIcon(String iconUrl) {
        this.iconUrl = iconUrl;
    }

    public Long getId() {
        return id;
    }

    public String getName() {
        return name;
    }

    public String getIconUrl() {
        return iconUrl;
    }
    public Long getOwnerId() {return ownerId;}

    public Instant getCreatedAt() {
        return createdAt;
    }
}
