package com.example.discord.server.dto;

import com.fasterxml.jackson.annotation.JsonSetter;
import com.fasterxml.jackson.annotation.Nulls;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Size;

public class UpdateServerRequest {
    @Size(min = 2, max = 100)
    private String name;

    @Size(max = 2048)
    private String iconUrl;
    private boolean iconUrlProvided;

    @JsonSetter(nulls = Nulls.FAIL)
    public void setName(String name) {
        this.name = name.strip();
    }

    public void setIconUrl(String iconUrl) {
        this.iconUrl = iconUrl;
        this.iconUrlProvided = true;
    }

    // return false -> automatically throw exception
    @AssertTrue(message = "Provide name or iconUrl")
    public boolean isUpdateRequested() {
        return name != null || iconUrlProvided;
    }

    public String getName() {
        return name;
    }

    public String getIconUrl() {
        return iconUrl;
    }

    public boolean hasIconUrl() {
        return iconUrlProvided;
    }
}
