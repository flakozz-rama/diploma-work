package com.aigympro.backend.notify.email;

public record EmailMessage(
    String to,
    String subject,
    String html,
    String text
) {
}

