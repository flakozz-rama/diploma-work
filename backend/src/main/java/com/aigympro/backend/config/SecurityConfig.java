package com.aigympro.backend.config;

import com.aigympro.backend.auth.JwtAuthFilter;
import com.aigympro.backend.i18n.SecurityErrorHandlers;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.MessageSource;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.Arrays;
import java.util.List;
import java.util.stream.Collectors;

@Configuration
public class SecurityConfig {

    @Value("${app.cors.allowed-origin-patterns:http://localhost:3000,http://localhost:3002,http://localhost:8080}")
    private String allowedOriginPatterns;

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();
        configuration.setAllowedOriginPatterns(
            Arrays.stream(allowedOriginPatterns.split(","))
                .map(String::trim)
                .filter(origin -> !origin.isEmpty())
                .collect(Collectors.toList())
        );
        configuration.setAllowedMethods(Arrays.asList("GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"));
        configuration.setAllowedHeaders(List.of("*"));
        configuration.setAllowCredentials(true);
        configuration.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", configuration);
        return source;
    }

    @Bean
    public SecurityFilterChain filterChain(
        HttpSecurity http,
        JwtAuthFilter jwt,
        ObjectMapper objectMapper,
        MessageSource messages
    ) throws Exception {

        http.cors(cors -> cors.configurationSource(corsConfigurationSource()));
        http.csrf(AbstractHttpConfigurer::disable);

        http.sessionManagement(session ->
                session.sessionCreationPolicy(SessionCreationPolicy.STATELESS)
        );

        http.formLogin(AbstractHttpConfigurer::disable);
        http.httpBasic(AbstractHttpConfigurer::disable);

        // Localized JSON errors for auth/permission failures (mobile/web friendly).
        http.exceptionHandling(eh -> eh
            .authenticationEntryPoint(SecurityErrorHandlers.authenticationEntryPoint(objectMapper, messages))
            .accessDeniedHandler(SecurityErrorHandlers.accessDeniedHandler(objectMapper, messages))
        );

        http.authorizeHttpRequests(auth -> auth
                // public auth endpoints
                .requestMatchers(
                        "/auth/register",
                        "/auth/login",
                        "/auth/oauth/**",
                        "/auth/refresh",
                        "/auth/logout",
                        "/auth/forgot-password",
                        "/auth/reset-password",

                        // Some deployments mount backend under /api via reverse proxy.
                        // Allow both variants to avoid accidental 401s.
                        "/api/auth/register",
                        "/api/auth/login",
                        "/api/auth/oauth/**",
                        "/api/auth/refresh",
                        "/api/auth/logout",
                        "/api/auth/forgot-password",
                        "/api/auth/reset-password"
                ).permitAll()

                // healthcheck (for k8s / load balancers)
                .requestMatchers("GET", "/health").permitAll()

                // websocket endpoints (auth is handled by handshake interceptor)
                .requestMatchers("/ws/**").permitAll()

                // swagger / openapi
                .requestMatchers(
                        "/v3/api-docs/**",
                        "/swagger-ui/**",
                        "/swagger-ui.html"
                ).permitAll()

                // allow Spring Boot error dispatcher to return correct status codes
                .requestMatchers("/error").permitAll()

                // public workout endpoints (GET only)
                .requestMatchers("GET", "/api/workouts", "/api/workouts/**").permitAll()

                // everything else requires JWT
                .anyRequest().authenticated()
        );

        http.addFilterBefore(jwt, UsernamePasswordAuthenticationFilter.class);

        return http.build();
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration cfg) throws Exception {
        return cfg.getAuthenticationManager();
    }
}
