package com.aigympro.backend.auth;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.*;

@Component
public class JwtAuthFilter extends OncePerRequestFilter {

    private static final Logger log = LoggerFactory.getLogger(JwtAuthFilter.class);
    private final JwtService jwt;

    public JwtAuthFilter(JwtService jwt) {
        this.jwt = jwt;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        String token = null;
        String tokenSource = null;

        log.debug("Processing request: {} {}", req.getMethod(), req.getRequestURI());

        // First, try to get token from Authorization header
        String auth = req.getHeader(HttpHeaders.AUTHORIZATION);
        if (auth != null && auth.startsWith("Bearer ")) {
            token = auth.substring(7);
            tokenSource = "Authorization header";
        }

        // If not in header, check for accessToken cookie
        if (token == null && req.getCookies() != null) {
            log.debug("Checking cookies for accessToken");
            for (Cookie cookie : req.getCookies()) {
                log.debug("Found cookie: {} = {}", cookie.getName(), cookie.getValue().substring(0, Math.min(20, cookie.getValue().length())) + "...");
                if ("accessToken".equals(cookie.getName())) {
                    token = cookie.getValue();
                    tokenSource = "Cookie";
                    log.debug("Found accessToken in cookie");
                    break;
                }
            }
        } else if (req.getCookies() == null) {
            log.debug("No cookies in request");
        }

        // If token found (from either source), validate and set authentication
        if (token != null) {
            final String finalToken = token; // Make final for inner class
            log.debug("Token found from: {}", tokenSource);
            try {
                var claims = jwt.parse(finalToken).getBody();
                UUID userId = UUID.fromString(claims.getSubject());
                @SuppressWarnings("unchecked")
                var roles = (List<String>) claims.get("roles");
                var authorities = roles==null ? List.<SimpleGrantedAuthority>of()
                        : roles.stream().map(r -> new SimpleGrantedAuthority("ROLE_"+r)).toList();

                var authentication = new AbstractAuthenticationToken(authorities) {
                    @Override public Object getCredentials() { return finalToken; }
                    @Override public Object getPrincipal() { return userId; }
                    @Override public boolean isAuthenticated() { return true; }
                };
                SecurityContextHolder.getContext().setAuthentication(authentication);
                log.debug("Authentication set for user: {}", userId);
            } catch (Exception e) {
                log.error("Token validation failed: {}", e.getMessage());
                SecurityContextHolder.clearContext();
            }
        } else {
            log.debug("No token found in request");
        }
        chain.doFilter(req, res);
    }
}
