package com.typeversity.backend;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.jayway.jsonpath.JsonPath;
import com.typeversity.backend.model.User;
import com.typeversity.backend.repository.TestResultRepository;
import com.typeversity.backend.repository.UserRepository;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

// sends real requests through security, validation and the database, the same way the page would
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ApiTests {

    private static final String PASSWORD = "correct horse";

    @Autowired MockMvc mvc;
    @Autowired UserRepository users;
    @Autowired TestResultRepository results;
    @Autowired JwtEncoder jwtEncoder;

    @BeforeEach
    void emptyDatabase() {
        users.deleteAll();
    }

    private ResultActions send(String path, String username, String password) throws Exception {
        return mvc.perform(json(post(path), """
                {"username": "%s", "password": "%s"}""".formatted(username, password)));
    }

    private static MockHttpServletRequestBuilder json(MockHttpServletRequestBuilder request, String body) {
        return request.contentType(MediaType.APPLICATION_JSON).content(body);
    }

    private static MockHttpServletRequestBuilder as(String token, MockHttpServletRequestBuilder request) {
        return request.header("Authorization", "Bearer " + token);
    }

    private String register(String username) throws Exception {
        String body = send("/api/auth/register", username, PASSWORD)
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return JsonPath.read(body, "$.token");
    }

    private static String row(long at) {
        return """
                {"at": %d, "mode": "words", "wpm": 61.5, "accuracy": 0.97, "ms": 30000}""".formatted(at);
    }

    @Test
    void registeringLogsYouInAndRemembersWhen() throws Exception {
        String token = register("Diyor");
        Instant createdAt = users.findByUsername("diyor").orElseThrow().getCreatedAt();
        assertThat(createdAt).isBetween(Instant.now().minus(1, ChronoUnit.MINUTES), Instant.now());
        mvc.perform(as(token, get("/api/me")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.username").value("diyor"))
                .andExpect(jsonPath("$.createdAt").value(createdAt.toString()))
                .andExpect(jsonPath("$.password").doesNotExist());
    }

    @Test
    void passwordsAreStoredHashed() throws Exception {
        register("diyor");
        User user = users.findByUsername("diyor").orElseThrow();
        assertThat(user.getPassword()).startsWith("$2").doesNotContain(PASSWORD);
    }

    @Test
    void usernamesAreUniqueIgnoringCase() throws Exception {
        register("diyor");
        send("/api/auth/register", "DIYOR", PASSWORD)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.detail").value("username already taken"));
    }

    @Test
    void badSignUpsSayWhatIsWrong() throws Exception {
        send("/api/auth/register", "<b>", PASSWORD)
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("username needs 3 to 16 letters, numbers or underscores"));
        send("/api/auth/register", "diyor", "short")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("password needs 8 to 72 characters"));
        send("/api/auth/register", "diyor", "é".repeat(40))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value("password is too long"));
    }

    @Test
    void loginNeedsTheRightPassword() throws Exception {
        register("diyor");
        send("/api/auth/login", "Diyor", PASSWORD).andExpect(status().isOk()).andExpect(jsonPath("$.token").isNotEmpty());
        for (String[] wrong : new String[][] {{"diyor", "wrong password"}, {"nobody", PASSWORD}}) {
            send("/api/auth/login", wrong[0], wrong[1])
                    .andExpect(status().isUnauthorized())
                    .andExpect(jsonPath("$.detail").value("wrong username or password"));
        }
    }

    @Test
    void everythingElseNeedsAValidToken() throws Exception {
        String token = register("diyor");
        mvc.perform(get("/api/me")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/me/results")).andExpect(status().isUnauthorized());
        mvc.perform(as(token.substring(0, token.length() - 5) + "AAAAA", get("/api/me"))).andExpect(status().isUnauthorized());
    }

    @Test
    void expiredTokensStopWorking() throws Exception {
        register("diyor");
        Instant past = Instant.now().minus(1, ChronoUnit.DAYS);
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .subject(users.findByUsername("diyor").orElseThrow().getId().toString())
                .issuedAt(past.minus(30, ChronoUnit.DAYS)).expiresAt(past).build();
        String token = jwtEncoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims)).getTokenValue();
        mvc.perform(as(token, get("/api/me"))).andExpect(status().isUnauthorized());
    }

    @Test
    void savingTheSameTestTwiceCountsItOnce() throws Exception {
        String token = register("diyor");
        mvc.perform(as(token, json(post("/api/me/results"), "[%s, %s, %s]".formatted(row(2), row(1), row(2)))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.added").value(2));
        mvc.perform(as(token, json(post("/api/me/results"), "[%s, %s]".formatted(row(2), row(3)))))
                .andExpect(jsonPath("$.added").value(1));
        mvc.perform(as(token, get("/api/me/results")))
                .andExpect(content().json("[%s, %s, %s]".formatted(row(1), row(2), row(3))));
    }

    @Test
    void youOnlySeeYourOwnTests() throws Exception {
        String mine = register("diyor");
        String theirs = register("friend");
        mvc.perform(as(mine, json(post("/api/me/results"), "[%s]".formatted(row(1))))).andExpect(status().isOk());
        // two people can finish a test at the same millisecond
        mvc.perform(as(theirs, json(post("/api/me/results"), "[%s]".formatted(row(1))))).andExpect(jsonPath("$.added").value(1));
        mvc.perform(as(theirs, get("/api/me/results"))).andExpect(jsonPath("$", hasSize(1)));
    }

    @Test
    void impossibleResultsAreRefused() throws Exception {
        String token = register("diyor");
        String good = row(1);
        for (String bad : new String[] {
            good.replace("61.5", "9000"), good.replace("0.97", "1.5"), good.replace("words", "<b>"), good.replace("30000", "-1"),
            good.replace("\"wpm\": 61.5, ", ""), "null"
        }) {
            mvc.perform(as(token, json(post("/api/me/results"), "[%s]".formatted(bad)))).andExpect(status().isBadRequest());
        }
        String tooMany = IntStream.rangeClosed(1, 501).mapToObj(ApiTests::row).collect(Collectors.joining(",", "[", "]"));
        mvc.perform(as(token, json(post("/api/me/results"), tooMany))).andExpect(status().isBadRequest());
        assertThat(results.count()).isZero();
    }

    @Test
    void deletingAnAccountDeletesItsTestsAndItsLogin() throws Exception {
        String token = register("diyor");
        mvc.perform(as(token, json(post("/api/me/results"), "[%s]".formatted(row(1))))).andExpect(status().isOk());
        mvc.perform(as(token, delete("/api/me"))).andExpect(status().isNoContent());
        assertThat(results.count()).isZero();
        mvc.perform(as(token, get("/api/me"))).andExpect(status().isUnauthorized());
    }

    @Test
    void onlyThePageItselfCanCallTheApiFromABrowser() throws Exception {
        mvc.perform(options("/api/me").header("Origin", "http://localhost:5173").header("Access-Control-Request-Method", "GET"))
                .andExpect(status().isOk())
                .andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:5173"));
        mvc.perform(options("/api/me").header("Origin", "https://evil.example").header("Access-Control-Request-Method", "GET"))
                .andExpect(status().isForbidden());
    }
}
