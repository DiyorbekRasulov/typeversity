package com.typeversity.backend.repository;

import com.typeversity.backend.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

// extending JpaRepository gives us save, findById, findAll, delete, and more for free
// we just declare the extra lookup methods we need, spring data writes the implementation automatically
public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByUsername(String username);
    boolean existsByUsername(String username);
}