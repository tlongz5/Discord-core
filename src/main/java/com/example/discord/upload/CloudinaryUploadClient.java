package com.example.discord.upload;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.UUID;

@Component
public class CloudinaryUploadClient implements UploadClient {
    private static final String FOLDER = "piko_uploads";
    private final CloudinaryProperties props;
    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;

    public CloudinaryUploadClient(CloudinaryProperties props, ObjectMapper objectMapper) {
        this.props = props;
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .build();
    }

    @Override
    public UploadResponse uploadImage(byte[] bytes, String filename, String contentType) {
        if (!props.isConfigured()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE,
                    "Cloudinary upload is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET.");
        }
        String timestamp = String.valueOf(Instant.now().getEpochSecond());
        String toSign = "folder=" + FOLDER + "&timestamp=" + timestamp + props.apiSecret();
        String signature = sha1Hex(toSign);
        String boundary = "----PikoBoundary" + UUID.randomUUID().toString().replace("-", "");
        String safeName = sanitizeFilename(filename);

        byte[] body = buildMultipartBody(boundary, safeName, contentType, bytes, timestamp, signature);
        URI uri = URI.create("https://api.cloudinary.com/v1_1/" + props.cloudName() + "/image/upload");

        HttpRequest request = HttpRequest.newBuilder(uri)
                .timeout(Duration.ofSeconds(30))
                .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                .POST(HttpRequest.BodyPublishers.ofByteArray(body))
                .build();

        try {
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Cloudinary rejected upload (" + response.statusCode() + ")");
            }
            JsonNode root = objectMapper.readTree(response.body());
            JsonNode secureUrl = root.get("secure_url");
            JsonNode publicId = root.get("public_id");
            if (secureUrl == null || !secureUrl.isString() || publicId == null || !publicId.isString()) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Invalid Cloudinary response");
            }
            return new UploadResponse(secureUrl.asString(), publicId.asString());
        } catch (IOException ex) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Failed to contact Cloudinary", ex);
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Upload interrupted", ex);
        }
    }

    private byte[] buildMultipartBody(String boundary, String filename, String contentType,
                                      byte[] fileBytes, String timestamp, String signature) {
        try {
            ByteArrayOutputStream out = new ByteArrayOutputStream(fileBytes.length + 1024);
            appendTextField(out, boundary, "api_key", props.apiKey());
            appendTextField(out, boundary, "timestamp", timestamp);
            appendTextField(out, boundary, "folder", FOLDER);
            appendTextField(out, boundary, "signature", signature);

            String header = "--" + boundary + "\r\n"
                    + "Content-Disposition: form-data; name=\"file\"; filename=\"" + filename + "\"\r\n"
                    + "Content-Type: " + contentType + "\r\n\r\n";
            out.write(header.getBytes(StandardCharsets.UTF_8));
            out.write(fileBytes);
            out.write(("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8));
            return out.toByteArray();
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to build multipart body", ex);
        }
    }

    private static void appendTextField(ByteArrayOutputStream out, String boundary, String name, String value) throws IOException {
        String part = "--" + boundary + "\r\n"
                + "Content-Disposition: form-data; name=\"" + name + "\"\r\n\r\n"
                + value + "\r\n";
        out.write(part.getBytes(StandardCharsets.UTF_8));
    }

    private static String sha1Hex(String value) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-1");
            return HexFormat.of().formatHex(md.digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-1 unavailable", ex);
        }
    }

    private static String sanitizeFilename(String filename) {
        if (filename == null || filename.isBlank()) {
            return "upload.png";
        }
        return filename.replaceAll("[^a-zA-Z0-9._-]", "_");
    }
}
