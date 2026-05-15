package com.aigympro.backend.notify;

import com.aigympro.backend.notify.email.EmailTemplateService;
import com.aigympro.backend.notify.email.MailgunEmailService;
import com.aigympro.backend.notify.push.OneSignalPushService;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;

@Service
public class NotifyService {

    private final MailgunEmailService mailgun;
    private final EmailTemplateService templates;
    private final OneSignalPushService oneSignal;

    public NotifyService(MailgunEmailService mailgun, EmailTemplateService templates, OneSignalPushService oneSignal) {
        this.mailgun = mailgun;
        this.templates = templates;
        this.oneSignal = oneSignal;
    }

    public void sendPasswordResetEmail(String toEmail, String token) {
        mailgun.send(templates.passwordReset(toEmail, token));
    }

    public void sendConsultationBookedEmail(String toEmail, String whenIso, String roleLabel) {
        mailgun.send(templates.consultationBooked(toEmail, whenIso, roleLabel));
    }

    public void sendConsultationCancelledEmail(String toEmail, String roleLabel) {
        mailgun.send(templates.consultationCancelled(toEmail, roleLabel));
    }

    public void pushToUserIds(List<String> userIds, String title, String body, Map<String, Object> data) {
        oneSignal.sendToExternalIds(userIds, title, body, data);
    }
}
