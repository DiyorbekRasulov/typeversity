package com.typeversity.backend.service;

import com.typeversity.backend.dto.ResultRow;
import com.typeversity.backend.model.TestResult;
import com.typeversity.backend.model.User;
import com.typeversity.backend.repository.TestResultRepository;
import com.typeversity.backend.repository.UserRepository;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class AccountService {

    private final UserRepository users;
    private final TestResultRepository results;

    public AccountService(UserRepository users, TestResultRepository results) {
        this.users = users;
        this.results = results;
    }

    // a token stays valid until it expires, even if the account behind it was deleted
    public User userFor(Jwt token) {
        return users.findById(Long.valueOf(token.getSubject()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "this account doesnt exist anymore"));
    }

    public List<ResultRow> resultsOf(User user) {
        return results.findByUserIdOrderByFinishedAt(user.getId()).stream().map(ResultRow::of).toList();
    }

    // saves only the tests this account doesnt have yet and says how many that was
    // so the browser can safely send the same tests again when its not sure they arrived
    @Transactional
    public int save(User user, List<ResultRow> rows) {
        Map<Long, ResultRow> fresh = new LinkedHashMap<>();
        rows.forEach(row -> fresh.put(row.at(), row));
        for (TestResult saved : results.findByUserIdAndFinishedAtIn(user.getId(), List.copyOf(fresh.keySet()))) {
            fresh.remove(saved.getFinishedAt());
        }
        results.saveAll(fresh.values().stream().map(row -> row.toEntity(user.getId())).toList());
        return fresh.size();
    }

    // the database deletes their results along with them
    public void delete(User user) {
        users.delete(user);
    }
}
