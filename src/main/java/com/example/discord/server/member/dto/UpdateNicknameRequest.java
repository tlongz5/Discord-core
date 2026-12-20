package com.example.discord.server.member.dto;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Size;

public class UpdateNicknameRequest {
    @Size(max = 100)
    private String nickname;
    private boolean nicknameProvided;

    public void setNickname(String nickname) {
        this.nickname = nickname == null ? null : nickname.strip();
        this.nicknameProvided = true;
    }

    @AssertTrue(message = "Provide nickname")
    public boolean isNicknameProvided() {
        return nicknameProvided;
    }

    public String getNickname() {
        return nickname == null || nickname.isEmpty() ? null : nickname;
    }
}
