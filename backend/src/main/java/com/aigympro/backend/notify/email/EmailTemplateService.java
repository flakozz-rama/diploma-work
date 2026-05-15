package com.aigympro.backend.notify.email;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class EmailTemplateService {

    private final String appName;
    private final String publicBaseUrl;

    public EmailTemplateService(
        @Value("${app.public-base-url:http://localhost:3000}") String publicBaseUrl,
        @Value("${app.name:AI Gym Pro}") String appName
    ) {
        this.publicBaseUrl = publicBaseUrl;
        this.appName = appName;
    }

    public EmailMessage passwordReset(String toEmail, String token) {
        String resetUrl = publicBaseUrl.replaceAll("/+$", "") + "/reset-password?token=" + token;
        String subject = appName + " · Password reset";
        String html = layout(
            "Reset your password",
            "We received a request to reset your password. If this was you, click the button below.",
            button("Reset password", resetUrl),
            small("If you didn't request this, you can ignore this email.")
        );
        String text = "Reset your password:\n" + resetUrl + "\n\nIf you didn't request this, ignore this email.";
        return new EmailMessage(toEmail, subject, html, text);
    }

    public EmailMessage consultationBooked(String toEmail, String whenIso, String roleLabel) {
        String subject = appName + " · Consultation booked";
        String html = layout(
            "Consultation booked",
            "A consultation slot has been booked (" + escape(roleLabel) + ").",
            bullet("Scheduled for: " + escape(whenIso)),
            small("Open the app to see details.")
        );
        String text = "Consultation booked (" + roleLabel + "). Scheduled for: " + whenIso;
        return new EmailMessage(toEmail, subject, html, text);
    }

    public EmailMessage consultationCancelled(String toEmail, String roleLabel) {
        String subject = appName + " · Consultation booking cancelled";
        String html = layout(
            "Booking cancelled",
            "A consultation booking has been cancelled (" + escape(roleLabel) + ").",
            small("Open the app to see details.")
        );
        String text = "Consultation booking cancelled (" + roleLabel + ").";
        return new EmailMessage(toEmail, subject, html, text);
    }

    private String layout(String title, String lead, String... bodyBlocks) {
        StringBuilder body = new StringBuilder();
        for (String block : bodyBlocks) {
            body.append(block);
        }

        return """
            <!doctype html>
            <html lang="en">
              <head>
                <meta charset="utf-8" />
                <meta name="viewport" content="width=device-width,initial-scale=1" />
                <title>%s</title>
              </head>
              <body style="margin:0;padding:0;background:#0B1220;font-family:Inter,Segoe UI,Roboto,Arial,sans-serif;">
                <table role="presentation" cellpadding="0" cellspacing="0" width="100%%" style="background:#0B1220;padding:32px 12px;">
                  <tr>
                    <td align="center">
                      <table role="presentation" cellpadding="0" cellspacing="0" width="600" style="max-width:600px;background:#0F172A;border:1px solid rgba(148,163,184,0.18);border-radius:18px;overflow:hidden;">
                        <tr>
                          <td style="padding:26px 26px 18px 26px;background:linear-gradient(135deg,#3B82F6 0%%,#22D3EE 100%%);">
                            <div style="font-weight:700;font-size:18px;color:#ffffff;letter-spacing:0.2px;">%s</div>
                          </td>
                        </tr>
                        <tr>
                          <td style="padding:26px;">
                            <div style="font-size:22px;font-weight:800;color:#E2E8F0;line-height:1.2;">%s</div>
                            <div style="margin-top:10px;font-size:14px;color:#94A3B8;line-height:1.6;">%s</div>
                            <div style="margin-top:18px;">%s</div>
                          </td>
                        </tr>
                        <tr>
                          <td style="padding:18px 26px 26px 26px;color:#64748B;font-size:12px;line-height:1.5;">
                            This email was sent by %s.
                          </td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                </table>
              </body>
            </html>
            """.formatted(
            escape(title),
            escape(appName),
            escape(title),
            escape(lead),
            body.toString(),
            escape(appName)
        );
    }

    private static String button(String label, String url) {
        return """
            <div style="margin:18px 0 10px 0;">
              <a href="%s" style="display:inline-block;padding:12px 16px;border-radius:12px;background:#3B82F6;color:#ffffff;text-decoration:none;font-weight:700;">
                %s
              </a>
            </div>
            <div style="font-size:12px;color:#64748B;word-break:break-all;">%s</div>
            """.formatted(escapeAttr(url), escape(label), escape(url));
    }

    private static String bullet(String text) {
        return """
            <div style="margin:10px 0 0 0;padding:10px 12px;border-radius:12px;background:rgba(148,163,184,0.08);color:#E2E8F0;font-size:13px;">
              %s
            </div>
            """.formatted(escape(text));
    }

    private static String small(String text) {
        return """
            <div style="margin-top:14px;color:#94A3B8;font-size:12px;line-height:1.6;">%s</div>
            """.formatted(escape(text));
    }

    private static String escape(String s) {
        if (s == null) return "";
        return s.replace("&", "&amp;")
            .replace("<", "&lt;")
            .replace(">", "&gt;")
            .replace("\"", "&quot;");
    }

    private static String escapeAttr(String s) {
        return escape(s).replace("'", "&#39;");
    }
}

