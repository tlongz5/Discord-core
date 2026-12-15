package com.example.discord.server.role.dto;

import jakarta.validation.constraints.*;

public record RoleRequest(
        @NotBlank @Size(max = 100) String name,
        @Min(0) @Max(16777215) Integer colorHex,
        @NotNull @PositiveOrZero Long permissions,
        @NotNull @PositiveOrZero Integer position
) {}
