package com.padhai.backend.service;
import com.padhai.backend.entity.Subscription;
import com.padhai.backend.repository.SubscriptionRepository;
import org.springframework.stereotype.Service;
import java.time.LocalDate;
import java.util.Optional;
import com.razorpay.Utils;
import com.razorpay.RazorpayClient;
import com.razorpay.Order;
import org.json.JSONObject;
import org.springframework.beans.factory.annotation.Value;
import com.razorpay.RazorpayClient;
import com.razorpay.Payment;
import com.razorpay.Utils;
import org.json.JSONObject;

@Service
public class SubscriptionService {

    private final SubscriptionRepository subscriptionRepository;


    @Value("${razorpay.key.id}")
    private String razorpayKeyId;

    @Value("${razorpay.key.secret}")
    private String razorpayKeySecret;

    // Price in rupees (500 normally; set SUBSCRIPTION_PRICE=10 on Render to test)
    @Value("${subscription.price}")
    private int priceRupees;

    public SubscriptionService(SubscriptionRepository subscriptionRepository) {
        this.subscriptionRepository = subscriptionRepository;
    }

    // Called when a payment succeeds — activates 1 month and remembers the payment id
    public Subscription activateSubscription(Long userId, String paymentId) {
        Subscription sub = new Subscription();
        sub.setUserId(userId);
        sub.setStartDate(LocalDate.now());
        sub.setEndDate(LocalDate.now().plusMonths(1)); // 1 month from today
        sub.setStatus("ACTIVE");
        sub.setPaymentId(paymentId);                    // NEW: save which payment paid for it
        return subscriptionRepository.save(sub);
    }

    // Is this user currently subscribed?
    public boolean isSubscriptionActive(Long userId) {
        Optional<Subscription> latest =
                subscriptionRepository.findTopByUserIdOrderByEndDateDesc(userId);

        if (latest.isEmpty()) {
            return false; // never subscribed
        }

        Subscription sub = latest.get();
        // Active if the end date is today or in the future
        return !sub.getEndDate().isBefore(LocalDate.now());
    }

    // create a Razorpay order for ₹500
    public String createOrder() throws Exception {
        RazorpayClient client = new RazorpayClient(razorpayKeyId, razorpayKeySecret);

        JSONObject orderRequest = new JSONObject();
        orderRequest.put("amount", priceRupees * 100); // rupees → paise (₹10 = 1000 paise)
        orderRequest.put("currency", "INR");
        orderRequest.put("receipt", "receipt_" + System.currentTimeMillis());

        Order order = client.orders.create(orderRequest);
        return order.toString(); // contains the order id
    }

    // verify the payment signature, then activate subscription
    public boolean verifyAndActivate(Long userId, String orderId,
                                     String paymentId, String signature) {
        try {
            // Step 1: verify the signature (proves payment is genuine + tied to our order)
            JSONObject options = new JSONObject();
            options.put("razorpay_order_id", orderId);
            options.put("razorpay_payment_id", paymentId);
            options.put("razorpay_signature", signature);

            boolean isValidSignature = Utils.verifyPaymentSignature(options, razorpayKeySecret);
            if (!isValidSignature) {
                return false; // signature invalid → reject
            }

            // NEW: this payment was already used once → reject (no free repeat months)
            if (subscriptionRepository.existsByPaymentId(paymentId)) {
                return false;
            }

            // Step 2: fetch the actual payment from Razorpay and check the amount
            RazorpayClient client = new RazorpayClient(razorpayKeyId, razorpayKeySecret);
            Payment payment = client.payments.fetch(paymentId);

            int amountPaid = payment.get("amount");     // amount in paise
            String status = payment.get("status");      // e.g. "captured"

            // Must be exactly ₹500 (50000 paise) AND successfully captured
            if (amountPaid != priceRupees * 100) {   // must match the current price exactly
                return false; // wrong amount → reject
            }
            if (!"captured".equals(status) && !"authorized".equals(status)) {
                return false; // payment not actually completed → reject
            }

            // All checks passed → activate subscription
            activateSubscription(userId, paymentId);
            return true;

        } catch (Exception e) {
            return false;
        }
    }
}