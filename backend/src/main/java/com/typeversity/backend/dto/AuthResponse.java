package com.typeversity.backend.dto;

// this represents what we send back after a successful register or login
// for now it just confirms the username, we will add the jwt token here once we build that part
public class AuthResponse {
    private String username;
    private String message;

    public AuthResponse(String username, String message) {
        this.username = username;
        this.message = message;
    }

    public String getUsername() {
        return username;
    }

    public String getMessage() {
        return message;
    }
}