package com.example.discord.upload;

public interface UploadClient {
    UploadResponse uploadImage(byte[] bytes, String filename, String contentType);
}
