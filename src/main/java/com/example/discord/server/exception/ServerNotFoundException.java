package com.example.discord.server.exception;

public class ServerNotFoundException extends RuntimeException {
    public ServerNotFoundException() {
        super("Server not found");
    }
}
