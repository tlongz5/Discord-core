package com.example.discord.shared.piko;

import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.io.InputStream;
import java.util.Collections;
import java.util.HashSet;
import java.util.Set;
import java.util.regex.Pattern;

@Component
public class PikoManifest {
    private static final String PIKO_PREFIX = "piko:";
    private static final Pattern HTTP_URL = Pattern.compile("^https?://\\S+$");
    private static final int MAX_URL_LENGTH = 2048;

    private final Set<String> avatars;
    private final Set<String> fx;
    private final Set<String> icons;

    public PikoManifest(ObjectMapper objectMapper) {
        try (InputStream in = new ClassPathResource("piko-manifest.json").getInputStream()) {
            JsonNode root = objectMapper.readTree(in);
            this.avatars = readSet(root, "avatars");
            this.fx = readSet(root, "fx");
            this.icons = readSet(root, "icons");
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to load piko-manifest.json", ex);
        }
    }

    private static Set<String> readSet(JsonNode root, String field) {
        Set<String> values = new HashSet<>();
        JsonNode node = root.get(field);
        if (node != null && node.isArray()) {
            for (JsonNode item : node) {
                if (item.isString()) {
                    values.add(item.asString());
                }
            }
        }
        return Collections.unmodifiableSet(values);
    }

    public Set<String> getAvatars() {
        return avatars;
    }

    public Set<String> getFx() {
        return fx;
    }

    public Set<String> getIcons() {
        return icons;
    }

    public boolean isValidHttpUrl(String value) {
        return value != null
                && !value.isBlank()
                && value.length() <= MAX_URL_LENGTH
                && HTTP_URL.matcher(value).matches();
    }

    public boolean isValidAvatarOrUrl(String value) {
        if (value == null) {
            return true;
        }
        if (value.isBlank() || value.length() > MAX_URL_LENGTH) {
            return false;
        }
        if (value.startsWith(PIKO_PREFIX)) {
            return avatars.contains(value.substring(PIKO_PREFIX.length()));
        }
        return HTTP_URL.matcher(value).matches();
    }

    public boolean isValidDecorationOrUrl(String value) {
        if (value == null) {
            return true;
        }
        if (value.isBlank() || value.length() > MAX_URL_LENGTH) {
            return false;
        }
        if (value.startsWith(PIKO_PREFIX)) {
            return fx.contains(value.substring(PIKO_PREFIX.length()));
        }
        return HTTP_URL.matcher(value).matches();
    }

    public boolean isValidServerIconOrUrl(String value) {
        if (value == null) {
            return true;
        }
        if (value.isBlank() || value.length() > MAX_URL_LENGTH) {
            return false;
        }
        if (value.startsWith(PIKO_PREFIX)) {
            String id = value.substring(PIKO_PREFIX.length());
            return avatars.contains(id) || icons.contains(id);
        }
        return HTTP_URL.matcher(value).matches();
    }
}
