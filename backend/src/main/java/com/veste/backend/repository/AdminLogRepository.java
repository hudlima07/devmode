package com.veste.backend.repository;
import com.veste.backend.model.*;
import org.springframework.data.jpa.repository.JpaRepository;
public interface AdminLogRepository extends JpaRepository<AdminLog, Long> {
}
