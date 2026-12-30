package com.typeversity.backend.repository;

import com.typeversity.backend.model.TestResult;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TestResultRepository extends JpaRepository<TestResult, Long> {
    List<TestResult> findByUserIdOrderByFinishedAt(long userId);

    List<TestResult> findByUserIdAndFinishedAtIn(long userId, Collection<Long> finishedAt);
}
