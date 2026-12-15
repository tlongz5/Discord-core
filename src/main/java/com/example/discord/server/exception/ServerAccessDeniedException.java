package com.example.discord.server.exception;

public class ServerAccessDeniedException extends RuntimeException {
    public ServerAccessDeniedException() {
        super("You do not have permission to perform this action on this server");
    }
}
