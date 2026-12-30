package com.typeversity.backend.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

// the json body for both register and login
public record Credentials(
        @NotNull(message = "username is missing")
        @Pattern(regexp = "[a-zA-Z0-9_]{3,16}", message = "username needs 3 to 16 letters, numbers or underscores")
        String username,
        @NotNull(message = "password is missing")
        @Size(min = 8, max = 72, message = "password needs 8 to 72 characters")
        String password) {
}
