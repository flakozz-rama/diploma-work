package com.aigympro.backend.bootstrap;

import com.aigympro.backend.auth.RoleEntity;
import com.aigympro.backend.auth.RoleRepository;
import com.aigympro.backend.auth.UserEntity;
import com.aigympro.backend.auth.UserRepository;
import com.aigympro.backend.auth.UserRoleEntity;
import com.aigympro.backend.auth.UserRoleRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.LinkedHashSet;
import java.util.Locale;
import java.util.Set;

@Component
public class AdminBootstrapRunner implements ApplicationRunner {

    private final UserRepository users;
    private final RoleRepository roles;
    private final UserRoleRepository userRoles;
    private final PasswordEncoder encoder;

    private final boolean enabled;
    private final String adminEmail;
    private final String adminPassword;
    private final String adminRolesCsv;

    private final String coachEmail;
    private final String coachPassword;
    private final String coachRolesCsv;

    private final String supportEmail;
    private final String supportPassword;
    private final String supportRolesCsv;

    public AdminBootstrapRunner(
        UserRepository users,
        RoleRepository roles,
        UserRoleRepository userRoles,
        PasswordEncoder encoder,
        @Value("${BOOTSTRAP_ADMIN_ENABLED:false}") boolean enabled,
        @Value("${BOOTSTRAP_ADMIN_EMAIL:}") String adminEmail,
        @Value("${BOOTSTRAP_ADMIN_PASSWORD:}") String adminPassword,
        @Value("${BOOTSTRAP_ADMIN_ROLES:ADMIN}") String adminRolesCsv,

        @Value("${BOOTSTRAP_COACH_EMAIL:}") String coachEmail,
        @Value("${BOOTSTRAP_COACH_PASSWORD:}") String coachPassword,
        @Value("${BOOTSTRAP_COACH_ROLES:COACH}") String coachRolesCsv,

        @Value("${BOOTSTRAP_SUPPORT_EMAIL:}") String supportEmail,
        @Value("${BOOTSTRAP_SUPPORT_PASSWORD:}") String supportPassword,
        @Value("${BOOTSTRAP_SUPPORT_ROLES:SUPPORT}") String supportRolesCsv
    ) {
        this.users = users;
        this.roles = roles;
        this.userRoles = userRoles;
        this.encoder = encoder;
        this.enabled = enabled;

        this.adminEmail = adminEmail == null ? "" : adminEmail.trim();
        this.adminPassword = adminPassword == null ? "" : adminPassword;
        this.adminRolesCsv = adminRolesCsv == null ? "ADMIN" : adminRolesCsv;

        this.coachEmail = coachEmail == null ? "" : coachEmail.trim();
        this.coachPassword = coachPassword == null ? "" : coachPassword;
        this.coachRolesCsv = coachRolesCsv == null ? "COACH" : coachRolesCsv;

        this.supportEmail = supportEmail == null ? "" : supportEmail.trim();
        this.supportPassword = supportPassword == null ? "" : supportPassword;
        this.supportRolesCsv = supportRolesCsv == null ? "SUPPORT" : supportRolesCsv;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (!enabled) return;
        bootstrapUser(adminEmail, adminPassword, adminRolesCsv);
        bootstrapUser(coachEmail, coachPassword, coachRolesCsv);
        bootstrapUser(supportEmail, supportPassword, supportRolesCsv);
    }

    private void bootstrapUser(String email, String password, String rolesCsv) {
        if (email == null || email.isBlank()) return;
        if (password == null || password.isBlank()) return;

        UserEntity user = users.findByEmailIgnoreCase(email).orElseGet(() -> {
            UserEntity created = new UserEntity();
            created.setEmail(email);
            created.setPasswordHash(encoder.encode(password));
            created.setStatus("ACTIVE");
            created.setEmailVerified(true);
            return users.save(created);
        });

        Set<String> desiredRoleCodes = parseRoleCodes(rolesCsv);
        for (String code : desiredRoleCodes) {
            RoleEntity role = roles.findByCode(code)
                .orElseThrow(() -> new IllegalStateException("Role " + code + " not found (check Flyway migrations)"));

            boolean alreadyHas = userRoles.findByUserId(user.getId()).stream()
                .anyMatch(ur -> ur.getRoleId().equals(role.getId()));
            if (alreadyHas) continue;

            UserRoleEntity link = new UserRoleEntity();
            link.setUserId(user.getId());
            link.setRoleId(role.getId());
            userRoles.save(link);
        }
    }

    private static Set<String> parseRoleCodes(String csv) {
        Set<String> out = new LinkedHashSet<>();
        for (String part : Arrays.stream(csv.split(",")).toList()) {
            String code = part.trim();
            if (code.isBlank()) continue;
            out.add(code.toUpperCase(Locale.ROOT));
        }
        if (out.isEmpty()) out.add("ADMIN");
        return out;
    }
}
