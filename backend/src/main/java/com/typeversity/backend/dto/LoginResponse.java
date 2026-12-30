package com.typeversity.backend.dto;

// the browser keeps the token and sends it back with every request
public record LoginResponse(String token, AccountResponse account) {
}
