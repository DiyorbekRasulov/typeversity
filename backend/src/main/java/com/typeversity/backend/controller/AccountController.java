package com.typeversity.backend.controller;

import com.typeversity.backend.dto.AccountResponse;
import com.typeversity.backend.dto.ResultRow;
import com.typeversity.backend.dto.SaveResponse;
import com.typeversity.backend.service.AccountService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

// everything here works on whoever the token belongs to
// there is no user id in any url, so theres no way to ask for someone elses data
@RestController
@RequestMapping("/api/me")
public class AccountController {

    private static final int MAX_ROWS = 500; // per request, the browser sends more in batches

    private final AccountService accounts;

    public AccountController(AccountService accounts) {
        this.accounts = accounts;
    }

    @GetMapping
    public AccountResponse me(@AuthenticationPrincipal Jwt token) {
        return AccountResponse.of(accounts.userFor(token));
    }

    @DeleteMapping
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@AuthenticationPrincipal Jwt token) {
        accounts.delete(accounts.userFor(token));
    }

    @GetMapping("/results")
    public List<ResultRow> results(@AuthenticationPrincipal Jwt token) {
        return accounts.resultsOf(accounts.userFor(token));
    }

    @PostMapping("/results")
    public SaveResponse save(@AuthenticationPrincipal Jwt token, @RequestBody @Size(max = MAX_ROWS) List<@NotNull @Valid ResultRow> rows) {
        return new SaveResponse(accounts.save(accounts.userFor(token), rows));
    }
}
