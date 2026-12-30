package com.typeversity.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

// this represents one row in the users table
// table name is explicitly set to users since user is a reserved word in h2 and causes sql syntax errors
@Entity
@Table(name = "users")
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(unique = true, nullable = false)
    private String username;

    // this stores the hashed password, never the raw password
    @Column(nullable = false)
    private String password;

    // set by the server, so nobody can fake how long theyve had an account
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    // jpa requires a no argument constructor
    protected User() {
    }

    public User(String username, String password, Instant createdAt) {
        this.username = username;
        this.password = password;
        this.createdAt = createdAt;
    }

    public Long getId() {
        return id;
    }

    public String getUsername() {
        return username;
    }

    public String getPassword() {
        return password;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }
}
