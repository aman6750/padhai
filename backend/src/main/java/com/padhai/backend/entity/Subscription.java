package com.padhai.backend.entity;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDate;

@Entity
@Table(name = "subscriptions")
@Data
public class Subscription {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    // Which user this subscription belongs to
    private Long userId;

    private Long classId;

    private LocalDate startDate;

    private LocalDate endDate;

    // "ACTIVE" or "EXPIRED"
    private String status;

    // Razorpay payment id that paid for this subscription.
    // unique = true → the database refuses the same payment twice.
    @Column(unique = true)
    private String paymentId;


}