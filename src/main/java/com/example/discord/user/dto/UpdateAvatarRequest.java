package com.example.discord.user.dto;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Size;
import org.hibernate.validator.constraints.URL;

public class UpdateAvatarRequest {
    @Size(min = 1, max = 2048)
    @URL(regexp = "https?://\\S+")
    private String avatarUrl;

    @Size(min = 1, max = 2048)
    @URL(regexp = "https?://\\S+")
    private String avatarDecorationUrl;

    private boolean avatarProvided;
    private boolean decorationProvided;

    public void setAvatarUrl(String avatarUrl) {
        this.avatarUrl = avatarUrl;
        this.avatarProvided = true;
    }

    public void setAvatarDecorationUrl(String avatarDecorationUrl) {
        this.avatarDecorationUrl = avatarDecorationUrl;
        this.decorationProvided = true;
    }

    @AssertTrue(message = "Provide avatarUrl or avatarDecorationUrl")
    public boolean isUpdateRequested() {
        return avatarProvided || decorationProvided;
    }

    public boolean hasAvatarUrl() {
        return avatarProvided;
    }

    public boolean hasAvatarDecorationUrl() {
        return decorationProvided;
    }

    public String getAvatarUrl() {
        return avatarUrl;
    }

    public String getAvatarDecorationUrl() {
        return avatarDecorationUrl;
    }
}
