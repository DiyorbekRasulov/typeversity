package com.typeversity.backend.service;

import com.typeversity.backend.dto.AccountResponse;
import com.typeversity.backend.dto.Credentials;
import com.typeversity.backend.dto.LoginResponse;
import com.typeversity.backend.model.User;
import com.typeversity.backend.repository.UserRepository;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.Locale;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AuthService {

    private static final Duration TOKEN_LIFETIME = Duration.ofDays(30);
    private static final int BCRYPT_MAX_BYTES = 72;

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final JwtEncoder jwtEncoder;

    // spring automatically provides these when this service is created, this is called constructor injection
    public AuthService(UserRepository users, PasswordEncoder passwordEncoder, JwtEncoder jwtEncoder) {
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.jwtEncoder = jwtEncoder;
    }

    public LoginResponse register(Credentials request) {
        String username = normalize(request.username());
        // an emoji is one character but four bytes, so the size check on the request isnt enough
        if (request.password().getBytes(StandardCharsets.UTF_8).length > BCRYPT_MAX_BYTES) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "password is too long");
        }
        if (users.existsByUsername(username)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "username already taken");
        }
        // postgres keeps microseconds, cutting it here means the first response matches every later one
        Instant now = Instant.now().truncatedTo(ChronoUnit.MILLIS);
        return login(users.save(new User(username, passwordEncoder.encode(request.password()), now)));
    }

    public LoginResponse login(Credentials request) {
        // the same message either way, so it doesnt tell a stranger which half was right
        return users.findByUsername(normalize(request.username()))
                .filter(user -> passwordEncoder.matches(request.password(), user.getPassword()))
                .map(this::login)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "wrong username or password"));
    }

    private LoginResponse login(User user) {
        Instant now = Instant.now();
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .subject(user.getId().toString())
                .issuedAt(now)
                .expiresAt(now.plus(TOKEN_LIFETIME))
                .build();
        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        String token = jwtEncoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
        return new LoginResponse(token, AccountResponse.of(user));
    }

    // Diyor and diyor should be the same person
    private static String normalize(String username) {
        return username.toLowerCase(Locale.ROOT);
    }
}
