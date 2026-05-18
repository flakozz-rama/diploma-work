package com.aigympro.backend.auth;

import com.aigympro.backend.auth.dto.*;
import com.aigympro.backend.profile.ProfileEntity;
import com.aigympro.backend.profile.ProfileRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.server.ResponseStatusException;

import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.OffsetDateTime;
import java.util.*;

@Service
public class AuthService {

    private final UserRepository users;
    private final RoleRepository roles;
    private final UserRoleRepository userRoles;
    private final RefreshTokenRepository refreshTokens;
    private final PasswordResetTokenRepository passwordResetTokens;
    private final PasswordEncoder encoder;
    private final JwtService jwt;
    private final ProfileRepository profiles;
    private final String googleClientId;
    private final String appleClientId;
    private final RestTemplate restTemplate = new RestTemplate();
    private final boolean exposeResetToken;
    private final com.aigympro.backend.notify.NotifyService notifyService;

    // ВНИМАНИЕ: трактуем app.jwt.refreshTtl как "минуты"
    private final long refreshTtlMinutes;

    public AuthService(UserRepository users,
                       RoleRepository roles,
                       UserRoleRepository userRoles,
                       RefreshTokenRepository refreshTokens,
                       PasswordEncoder encoder,
                       JwtService jwt,
                       ProfileRepository profiles,
                       PasswordResetTokenRepository passwordResetTokens,
                       com.aigympro.backend.notify.NotifyService notifyService,
                       @Value("${app.jwt.refreshTtl}") long refreshTtlMinutes,
                       @Value("${app.oauth.google.client-id:}") String googleClientId,
                       @Value("${app.oauth.apple.client-id:}") String appleClientId,
                       @Value("${app.auth.expose-reset-token:false}") boolean exposeResetToken) {
        this.users = users;
        this.roles = roles;
        this.userRoles = userRoles;
        this.refreshTokens = refreshTokens;
        this.encoder = encoder;
        this.jwt = jwt;
        this.profiles = profiles;
        this.passwordResetTokens = passwordResetTokens;
        this.notifyService = notifyService;
        this.refreshTtlMinutes = refreshTtlMinutes;
        this.googleClientId = googleClientId;
        this.appleClientId = appleClientId;
        this.exposeResetToken = exposeResetToken;
    }

    @Transactional
    public AuthResponse register(RegisterRequest req) {
        users.findByEmailIgnoreCase(req.email()).ifPresent(u -> {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already used");
        });

        var u = new UserEntity();
        u.setEmail(req.email());
        u.setPasswordHash(encoder.encode(req.password()));
        u.setStatus("ACTIVE");
        u = users.save(u);

        // роль USER
        var roleUser = roles.findByCode("USER")
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Role USER not found"));
        var link = new UserRoleEntity();
        link.setUserId(u.getId());
        link.setRoleId(roleUser.getId());
        userRoles.save(link);

        if (req.firstName() != null || req.lastName() != null) {
            ProfileEntity profile = new ProfileEntity();
            profile.setUser(u);
            profile.setFirstName(req.firstName());
            profile.setLastName(req.lastName());
            profiles.save(profile);
        }

        return issueTokens(u);
    }

    public AuthResponse login(LoginRequest req) {
        var u = users.findByEmailIgnoreCase(req.email())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Bad credentials"));

        if (!encoder.matches(req.password(), u.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Bad credentials");
        }

        return issueTokens(u);
    }

    @Transactional
    public AuthResponse loginWithGoogle(GoogleOAuthRequest req) {
        if (googleClientId == null || googleClientId.isBlank()) {
            throw new ResponseStatusException(HttpStatus.NOT_IMPLEMENTED, "Google OAuth is not configured");
        }

        Map<String, Object> tokenInfo;
        try {
            String url = "https://oauth2.googleapis.com/tokeninfo?id_token=" +
                java.net.URLEncoder.encode(req.idToken(), StandardCharsets.UTF_8);
            tokenInfo = restTemplate.getForObject(url, Map.class);
        } catch (RestClientException e) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid Google token");
        }

        if (tokenInfo == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid Google token");
        }

        String aud = Objects.toString(tokenInfo.get("aud"), "");
        if (!googleClientId.equals(aud)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid Google token audience");
        }

        String email = Objects.toString(tokenInfo.get("email"), "").trim();
        if (email.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Google token missing email");
        }

        String emailVerified = Objects.toString(tokenInfo.get("email_verified"), "false");
        boolean verified = "true".equalsIgnoreCase(emailVerified) || "1".equals(emailVerified);
        if (!verified) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Google email is not verified");
        }

        UserEntity user = users.findByEmailIgnoreCase(email).orElseGet(() -> {
            UserEntity created = new UserEntity();
            created.setEmail(email);
            created.setPasswordHash(encoder.encode(UUID.randomUUID() + "." + UUID.randomUUID()));
            created.setStatus("ACTIVE");
            created = users.save(created);

            var roleUser = roles.findByCode("USER")
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Role USER not found"));
            var link = new UserRoleEntity();
            link.setUserId(created.getId());
            link.setRoleId(roleUser.getId());
            userRoles.save(link);

            String firstName = Objects.toString(tokenInfo.get("given_name"), "").trim();
            String lastName = Objects.toString(tokenInfo.get("family_name"), "").trim();
            String name = Objects.toString(tokenInfo.get("name"), "").trim();
            if ((firstName.isBlank() && lastName.isBlank()) && !name.isBlank()) {
                String[] parts = name.split("\\s+", 2);
                firstName = parts.length > 0 ? parts[0] : "";
                lastName = parts.length > 1 ? parts[1] : "";
            }

            if (!firstName.isBlank() || !lastName.isBlank()) {
                ProfileEntity profile = new ProfileEntity();
                profile.setUser(created);
                profile.setFirstName(firstName.isBlank() ? null : firstName);
                profile.setLastName(lastName.isBlank() ? null : lastName);
                profiles.save(profile);
            }

            return created;
        });

        if (!"ACTIVE".equalsIgnoreCase(user.getStatus())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "User is blocked");
        }

        return issueTokens(user);
    }

    @Transactional
    public AuthResponse loginWithApple(AppleOAuthRequest req) {
        if (appleClientId == null || appleClientId.isBlank()) {
            throw new ResponseStatusException(HttpStatus.NOT_IMPLEMENTED, "Apple OAuth is not configured");
        }

        Jwt jwtToken = verifyAppleIdentityToken(req.identityToken());

        List<String> audience = jwtToken.getAudience();
        String aud = (audience == null || audience.isEmpty()) ? "" : audience.get(0);
        if (!appleClientId.equals(aud)) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid Apple token audience");
        }

        String email = jwtToken.getClaimAsString("email");
        if (email == null || email.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Apple token missing email");
        }

        Object emailVerifiedObj = jwtToken.getClaims().get("email_verified");
        boolean verified = false;
        if (emailVerifiedObj instanceof Boolean b) verified = b;
        if (emailVerifiedObj instanceof String s) verified = "true".equalsIgnoreCase(s) || "1".equals(s);
        if (!verified) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Apple email is not verified");
        }

        UserEntity user = users.findByEmailIgnoreCase(email).orElseGet(() -> {
            UserEntity created = new UserEntity();
            created.setEmail(email);
            created.setPasswordHash(encoder.encode(UUID.randomUUID() + "." + UUID.randomUUID()));
            created.setStatus("ACTIVE");
            created = users.save(created);

            var roleUser = roles.findByCode("USER")
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.INTERNAL_SERVER_ERROR, "Role USER not found"));
            var link = new UserRoleEntity();
            link.setUserId(created.getId());
            link.setRoleId(roleUser.getId());
            userRoles.save(link);

            // Apple does not always provide name claims in the identity token; keep profile optional.
            return created;
        });

        if (!"ACTIVE".equalsIgnoreCase(user.getStatus())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "User is blocked");
        }

        return issueTokens(user);
    }

    public AuthResponse refresh(RefreshRequest req) {
        var hash = sha256(req.refreshToken());

        var rt = refreshTokens.findByTokenHash(hash)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid refresh"));

        if (rt.isRevoked() || rt.getExpiresAt().isBefore(OffsetDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid refresh");
        }

        // ротация: помечаем старый как revoked и выдаем новый
        rt.setRevoked(true);
        refreshTokens.save(rt);

        var u = users.findById(rt.getUserId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid refresh"));

        return issueTokens(u, Optional.of(rt.getId()));
    }

    public ForgotPasswordResponse forgotPassword(ForgotPasswordRequest req) {
        // Always respond successfully to avoid leaking which emails exist.
        var userOpt = users.findByEmailIgnoreCase(req.email().trim());
        if (userOpt.isEmpty()) {
            return new ForgotPasswordResponse(null);
        }

        UserEntity user = userOpt.get();
        if (!"ACTIVE".equalsIgnoreCase(user.getStatus())) {
            return new ForgotPasswordResponse(null);
        }

        // Generate single-use token, store only hash.
        String tokenPlain = UUID.randomUUID() + "." + UUID.randomUUID() + "." + UUID.randomUUID();
        String tokenHash = sha256(tokenPlain);

        PasswordResetTokenEntity entity = new PasswordResetTokenEntity();
        entity.setUser(user);
        entity.setTokenHash(tokenHash);
        entity.setExpiresAt(OffsetDateTime.now().plusMinutes(30));
        passwordResetTokens.save(entity);

        // Send email if configured. For dev flows, token can also be returned by feature flag.
        try {
            notifyService.sendPasswordResetEmail(user.getEmail(), tokenPlain);
        } catch (Exception ignored) {
            // Don't fail the endpoint if email fails; still return generic response.
        }
        return new ForgotPasswordResponse(exposeResetToken ? tokenPlain : null);
    }

    public void resetPassword(ResetPasswordRequest req) {
        String tokenHash = sha256(req.resetToken());
        PasswordResetTokenEntity token = passwordResetTokens.findByTokenHash(tokenHash)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid reset token"));

        if (token.isUsed() || token.getExpiresAt().isBefore(OffsetDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid reset token");
        }

        UserEntity user = token.getUser();
        if (user == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid reset token");
        }
        if (!"ACTIVE".equalsIgnoreCase(user.getStatus())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "User is blocked");
        }

        user.setPasswordHash(encoder.encode(req.newPassword()));
        users.save(user);

        token.setUsedAt(OffsetDateTime.now());
        passwordResetTokens.save(token);

        // Revoke all refresh tokens for this user for safety.
        refreshTokens.findByUserIdAndRevokedFalse(user.getId()).forEach(rt -> {
            rt.setRevoked(true);
            refreshTokens.save(rt);
        });
    }

    public void logout(String refreshToken) {
        refreshTokens.findByTokenHash(sha256(refreshToken)).ifPresent(rt -> {
            rt.setRevoked(true);
            refreshTokens.save(rt);
        });
    }

    public MeResponse me(UUID userId) {
        var u = users.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        var r = userRoles.findByUserId(u.getId());
        var roleCodes = r.stream()
                .map(ur -> roles.findById(ur.getRoleId()).map(RoleEntity::getCode).orElse("?"))
                .toList();

        return new MeResponse(u.getId().toString(), u.getEmail(), roleCodes);
    }

    // ===== helpers

    private AuthResponse issueTokens(UserEntity u) {
        return issueTokens(u, Optional.empty());
    }

    private AuthResponse issueTokens(UserEntity u, Optional<UUID> rotatedFrom) {
        var roleCodes = userRoles.findByUserId(u.getId()).stream()
                .map(ur -> roles.findById(ur.getRoleId()).map(RoleEntity::getCode).orElse("?"))
                .toList();

        String access = jwt.generateAccess(u.getId(), u.getEmail(), roleCodes);

        // refresh — случайная строка, в БД кладем только sha256
        String refreshPlain = UUID.randomUUID() + "." + UUID.randomUUID();

        var rt = new RefreshTokenEntity();
        rt.setUserId(u.getId());
        rt.setTokenHash(sha256(refreshPlain));

        // FIX: refreshTtlMinutes (43200 минут = 30 дней)
        rt.setExpiresAt(OffsetDateTime.now().plusMinutes(refreshTtlMinutes));

        rotatedFrom.ifPresent(rt::setRotatedFromId);
        refreshTokens.save(rt);

        return new AuthResponse(access, refreshPlain);
    }

    private static String sha256(String s) {
        try {
            var md = MessageDigest.getInstance("SHA-256");
            var bytes = md.digest(s.getBytes(StandardCharsets.UTF_8));
            var sb = new StringBuilder();
            for (byte b : bytes) sb.append(String.format("%02x", b));
            return sb.toString();
        } catch (Exception e) {
            throw new RuntimeException(e);
        }
    }

    private Jwt verifyAppleIdentityToken(String identityToken) {
        try {
            JwtDecoder decoder = buildAppleJwtDecoder();
            return decoder.decode(identityToken);
        } catch (JwtException e) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Invalid Apple token");
        }
    }

    private JwtDecoder buildAppleJwtDecoder() {
        NimbusJwtDecoder decoder = NimbusJwtDecoder.withJwkSetUri("https://appleid.apple.com/auth/keys").build();

        OAuth2TokenValidator<Jwt> issuerValidator = JwtValidators.createDefaultWithIssuer("https://appleid.apple.com");
        OAuth2TokenValidator<Jwt> audienceValidator = (Jwt token) -> {
            List<String> aud = token.getAudience();
            if (aud != null && aud.contains(appleClientId)) {
                return OAuth2TokenValidatorResult.success();
            }
            return OAuth2TokenValidatorResult.failure(new OAuth2Error("invalid_token", "Invalid audience", null));
        };

        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(issuerValidator, audienceValidator));
        return decoder;
    }
}
