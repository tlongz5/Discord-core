package com.example.discord.auth.exception;

public class PasswordTooLongException extends RuntimeException {
    public PasswordTooLongException() {
        super("Password must not exceed 72 bytes");
    }
}
