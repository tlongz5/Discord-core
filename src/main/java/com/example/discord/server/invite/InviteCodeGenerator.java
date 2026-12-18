package com.example.discord.server.invite;

import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;

import static java.util.Base64.*;

@Component
public class InviteCodeGenerator {
    private final SecureRandom random = new SecureRandom();

    public String generateCode(){
        byte[] bytes = new byte[24];
        random.nextBytes(bytes);
        String code = getUrlEncoder() // Format to be URL safe
                .withoutPadding()
                .encodeToString(bytes);
        return code;
    }

    public String hashInviteCode(String code) throws NoSuchAlgorithmException {
        //messageDigest : use for hash algorithm
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        //string to bytes
        byte[] input = code.getBytes(StandardCharsets.UTF_8);

        byte[] hashedBytes = digest.digest(input);

        String codeHash = HexFormat.of().formatHex(hashedBytes);

        return  codeHash;
    }
}
