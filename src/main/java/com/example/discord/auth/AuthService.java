package com.example.discord.auth;

import com.example.discord.auth.dto.AuthResponse;
import com.example.discord.auth.dto.ChangePasswordRequest;
import com.example.discord.auth.dto.LoginRequest;
import com.example.discord.auth.dto.RegisterRequest;
import com.example.discord.auth.exception.AccountAlreadyExistsException;
import com.example.discord.auth.exception.InvalidCurrentPasswordException;
import com.example.discord.auth.exception.PasswordChangeException;
import com.example.discord.auth.exception.PasswordTooLongException;
import com.example.discord.auth.jwt.JwtProperties;
import com.example.discord.auth.jwt.JwtService;
import com.example.discord.user.AppUser;
import com.example.discord.user.Role;
import com.example.discord.user.UserRepo;
import org.hibernate.exception.ConstraintViolationException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.util.List;

@Service
public class AuthService {
    private final UserRepo userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final JwtProperties jwtProperties;

    public AuthService(UserRepo userRepository, PasswordEncoder passwordEncoder,
                       AuthenticationManager authenticationManager, JwtService jwtService,
                       JwtProperties jwtProperties) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.authenticationManager = authenticationManager;
        this.jwtService = jwtService;
        this.jwtProperties = jwtProperties;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        if (userRepository.existsByUsername(request.username())) {
            throw new AccountAlreadyExistsException("Username " + request.username() + " already exists");
        }
        if (userRepository.existsByEmail(request.email())) {
            throw new AccountAlreadyExistsException("Email " + request.email() + " already exists");
        }

        AppUser user = new AppUser(request.username(), request.email(), encodePassword(request.password()), Role.USER);
        userRepository.save(user);

        String token = jwtService.generateAccessToken(user.getUsername(), List.of(user.getRole().authority()));
        return authResponse(token);
    }

    public AuthResponse login(LoginRequest request) {
        Authentication authentication = authenticationManager.authenticate(
                UsernamePasswordAuthenticationToken.unauthenticated(request.username(), request.password())
        );
        return authResponse(jwtService.generateAccessToken(authentication));
    }

    @Transactional
    public void changePassword(String username, ChangePasswordRequest request) {
        AppUser user = userRepository.findByUsername(username)
                .orElseThrow(InvalidCurrentPasswordException::new);
        if (!passwordEncoder.matches(request.currentPassword(), user.getPassword())) {
            throw new InvalidCurrentPasswordException();
        }

        String newHash = encodePassword(request.newPassword());
        int updated = userRepository.changePassword(user.getId(), user.getPassword(), newHash);
        if (updated == 0) {
            throw new PasswordChangeException();
        }
    }

    private String encodePassword(String password) {
        if (password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new PasswordTooLongException();
        }
        return passwordEncoder.encode(password);
    }

    private AuthResponse authResponse(String token) {
        return new AuthResponse(token, "Bearer", jwtProperties.accessTokenTime().toSeconds());
    }
}
