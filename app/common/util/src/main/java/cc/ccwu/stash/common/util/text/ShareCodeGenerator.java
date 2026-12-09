package cc.ccwu.stash.common.util.text;

import java.security.SecureRandom;
import java.util.regex.Pattern;

public final class ShareCodeGenerator {

    private static final String SHARE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final Pattern CODE_PATTERN = Pattern.compile("^[A-Z0-9]{4,12}$");
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private ShareCodeGenerator() {
    }

    public static String generate(int length) {
        StringBuilder sb = new StringBuilder(length);
        for (int i = 0; i < length; i++) {
            sb.append(SHARE_ALPHABET.charAt(SECURE_RANDOM.nextInt(SHARE_ALPHABET.length())));
        }
        return sb.toString();
    }

    public static String normalizeAndValidate(String rawCode) {
        if (rawCode == null) {
            return null;
        }
        String code = rawCode.trim().toUpperCase();
        return CODE_PATTERN.matcher(code).matches() ? code : null;
    }
}
