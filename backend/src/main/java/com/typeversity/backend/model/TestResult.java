package com.typeversity.backend.model;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

// one finished typing test, only the summary and never the keystrokes
@Entity
@Table(name = "results")
public class TestResult {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private long userId;
    private long finishedAt; // ms since epoch, from the browsers clock
    private String testMode;
    private double wpm;
    private double accuracy;
    private long typingMs;

    // jpa requires a no argument constructor
    protected TestResult() {
    }

    public TestResult(long userId, long finishedAt, String testMode, double wpm, double accuracy, long typingMs) {
        this.userId = userId;
        this.finishedAt = finishedAt;
        this.testMode = testMode;
        this.wpm = wpm;
        this.accuracy = accuracy;
        this.typingMs = typingMs;
    }

    public long getFinishedAt() {
        return finishedAt;
    }

    public String getTestMode() {
        return testMode;
    }

    public double getWpm() {
        return wpm;
    }

    public double getAccuracy() {
        return accuracy;
    }

    public long getTypingMs() {
        return typingMs;
    }
}
