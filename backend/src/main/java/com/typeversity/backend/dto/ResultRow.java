package com.typeversity.backend.dto;

import com.typeversity.backend.model.TestResult;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.PositiveOrZero;

// the field names match the Result type in the frontend, so rows go back and forth unchanged
// boxed types so a missing field is an error and not a silent zero
public record ResultRow(
        @NotNull @Positive Long at,
        @NotNull @Pattern(regexp = "[a-z]{1,20}") String mode,
        @NotNull @DecimalMin("0") @DecimalMax("400") Double wpm,
        @NotNull @DecimalMin("0") @DecimalMax("1") Double accuracy,
        @NotNull @PositiveOrZero Long ms) {

    public static ResultRow of(TestResult r) {
        return new ResultRow(r.getFinishedAt(), r.getTestMode(), r.getWpm(), r.getAccuracy(), r.getTypingMs());
    }

    public TestResult toEntity(long userId) {
        return new TestResult(userId, at, mode, wpm, accuracy, ms);
    }
}
