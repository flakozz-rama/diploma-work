package com.aigympro.backend.auth;

import com.aigympro.backend.auth.dto.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.responses.ApiResponses;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.UUID;

@RestController
@RequestMapping("/auth")
@Tag(name = "Authentication", description = "Authentication and authorization endpoints")
public class AuthController {

    private final AuthService service;
    private final JwtService jwt;

    public AuthController(AuthService service, JwtService jwt) {
        this.service = service;
        this.jwt = jwt;
    }

    @Operation(summary = "Register new user", description = "Create a new user account with email and password")
    @ApiResponses(value = {
        @ApiResponse(responseCode = "200", description = "User registered successfully",
                content = @Content(schema = @Schema(implementation = AuthResponse.class))),
        @ApiResponse(responseCode = "400", description = "Invalid input data or email already exists",
                content = @Content)
    })
    @PostMapping("/register")
    public AuthResponse register(@Valid @RequestBody RegisterRequest req, HttpServletResponse response){
        AuthResponse authResponse = service.register(req);
        setAuthCookies(response, authResponse);
        return authResponse;
    }

    @Operation(summary = "Login", description = "Authenticate user and receive access and refresh tokens")
    @ApiResponses(value = {
        @ApiResponse(responseCode = "200", description = "Login successful",
                content = @Content(schema = @Schema(implementation = AuthResponse.class))),
        @ApiResponse(responseCode = "401", description = "Invalid credentials",
                content = @Content)
    })
    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest req, HttpServletResponse response){
        AuthResponse authResponse = service.login(req);
        setAuthCookies(response, authResponse);
        return authResponse;
    }

    @PostMapping("/oauth/google")
    public AuthResponse googleOAuth(@Valid @RequestBody GoogleOAuthRequest req, HttpServletResponse response) {
        AuthResponse authResponse = service.loginWithGoogle(req);
        setAuthCookies(response, authResponse);
        return authResponse;
    }

    @PostMapping("/oauth/apple")
    public AuthResponse appleOAuth(@Valid @RequestBody AppleOAuthRequest req, HttpServletResponse response) {
        AuthResponse authResponse = service.loginWithApple(req);
        setAuthCookies(response, authResponse);
        return authResponse;
    }

    @Operation(summary = "Refresh token", description = "Get new access token using refresh token")
    @ApiResponses(value = {
        @ApiResponse(responseCode = "200", description = "Token refreshed successfully",
                content = @Content(schema = @Schema(implementation = AuthResponse.class))),
        @ApiResponse(responseCode = "401", description = "Invalid or expired refresh token",
                content = @Content)
    })
    @PostMapping("/refresh")
    public AuthResponse refresh(
            @RequestBody(required = false) RefreshRequest bodyRequest,
            HttpServletRequest request,
            HttpServletResponse response
    ){
        String refreshToken = null;

        // Try to get refresh token from request body first (for mobile/Capacitor apps)
        if (bodyRequest != null && bodyRequest.refreshToken() != null) {
            refreshToken = bodyRequest.refreshToken();
        }

        // Fallback to cookie (for web browsers)
        if (refreshToken == null) {
            refreshToken = getRefreshTokenFromCookie(request);
        }

        if (refreshToken == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "error.no_refresh_token_found");
        }

        AuthResponse authResponse = service.refresh(new RefreshRequest(refreshToken));
        setAuthCookies(response, authResponse);
        return authResponse;
    }

    @Operation(summary = "Logout", description = "Invalidate refresh token and logout user")
    @ApiResponses(value = {
        @ApiResponse(responseCode = "204", description = "Logout successful"),
        @ApiResponse(responseCode = "400", description = "Invalid refresh token",
                content = @Content)
    })
    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpServletRequest request, HttpServletResponse response){
        String refreshToken = getRefreshTokenFromCookie(request);
        if (refreshToken != null) {
            service.logout(refreshToken);
        }
        clearAuthCookies(response);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/forgot-password")
    public ForgotPasswordResponse forgotPassword(@Valid @RequestBody ForgotPasswordRequest req) {
        return service.forgotPassword(req);
    }

    @PostMapping("/reset-password")
    public ResponseEntity<Void> resetPassword(@Valid @RequestBody ResetPasswordRequest req) {
        service.resetPassword(req);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Get current user info", description = "Get authenticated user information",
            security = @SecurityRequirement(name = "bearerAuth"))
    @ApiResponses(value = {
        @ApiResponse(responseCode = "200", description = "User info retrieved successfully",
                content = @Content(schema = @Schema(implementation = MeResponse.class))),
        @ApiResponse(responseCode = "401", description = "Unauthorized",
                content = @Content)
    })
    @GetMapping("/me")
    public MeResponse me(Authentication auth){
        if (auth == null || !auth.isAuthenticated()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "error.unauthorized");
        }

        Object principal = auth.getPrincipal();
        UUID userId;

        if (principal instanceof UUID u) {
            userId = u;
        } else if (principal instanceof String s) {
            userId = UUID.fromString(s);
        } else {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "error.unauthorized");
        }

        return service.me(userId);
    }

    private void setAuthCookies(HttpServletResponse response, AuthResponse authResponse) {
        // Access Token cookie (httpOnly, secure in production)
        Cookie accessTokenCookie = new Cookie("accessToken", authResponse.accessToken());
        accessTokenCookie.setHttpOnly(true);
        accessTokenCookie.setSecure(false); // Set to true in production with HTTPS
        accessTokenCookie.setPath("/");
        accessTokenCookie.setMaxAge(60 * 60); // 1 hour
        response.addCookie(accessTokenCookie);

        // Refresh Token cookie (httpOnly, secure in production)
        Cookie refreshTokenCookie = new Cookie("refreshToken", authResponse.refreshToken());
        refreshTokenCookie.setHttpOnly(true);
        refreshTokenCookie.setSecure(false); // Set to true in production with HTTPS
        refreshTokenCookie.setPath("/");
        refreshTokenCookie.setMaxAge(60 * 60 * 24 * 7); // 7 days
        response.addCookie(refreshTokenCookie);
    }

    private void clearAuthCookies(HttpServletResponse response) {
        Cookie accessTokenCookie = new Cookie("accessToken", "");
        accessTokenCookie.setHttpOnly(true);
        accessTokenCookie.setSecure(false);
        accessTokenCookie.setPath("/");
        accessTokenCookie.setMaxAge(0);
        response.addCookie(accessTokenCookie);

        Cookie refreshTokenCookie = new Cookie("refreshToken", "");
        refreshTokenCookie.setHttpOnly(true);
        refreshTokenCookie.setSecure(false);
        refreshTokenCookie.setPath("/");
        refreshTokenCookie.setMaxAge(0);
        response.addCookie(refreshTokenCookie);
    }

    private String getRefreshTokenFromCookie(HttpServletRequest request) {
        if (request.getCookies() != null) {
            for (Cookie cookie : request.getCookies()) {
                if ("refreshToken".equals(cookie.getName())) {
                    return cookie.getValue();
                }
            }
        }
        return null;
    }
}
