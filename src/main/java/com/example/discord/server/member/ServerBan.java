package com.example.discord.server.member;

import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

@Entity
@Table(name = "server_bans")
public class ServerBan {
    @EmbeddedId
    private ServerMemberId id;

    protected ServerBan() {}

    public ServerBan(ServerMemberId id) {
        this.id = id;
    }
}
