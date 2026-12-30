package com.typeversity.backend.dto;

import com.typeversity.backend.model.User;
import java.time.Instant;

// what anyone is allowed to see about their account, the password hash never leaves the server
public record AccountResponse(String username, Instant createdAt) {
    public static AccountResponse of(User user) {
        return new AccountResponse(user.getUsername(), user.getCreatedAt());
    }
}
