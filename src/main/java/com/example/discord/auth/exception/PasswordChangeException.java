package com.example.discord.auth.exception;

public class PasswordChangeException extends RuntimeException {
    public PasswordChangeException() {
        super("Could not update the password");
    }
}
