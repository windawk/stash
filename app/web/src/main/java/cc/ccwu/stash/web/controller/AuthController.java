package cc.ccwu.stash.web.controller;

import cc.ccwu.stash.biz.shared.idempotency.IdempotencyManager;
import cc.ccwu.stash.common.service.facade.api.AuthFacade;
import cc.ccwu.stash.common.service.facade.dto.AuthUserDTO;
import cc.ccwu.stash.common.service.facade.request.ChangePasswordRequest;
import cc.ccwu.stash.common.service.facade.request.LoginRequest;
import cc.ccwu.stash.common.service.facade.request.RegisterRequest;
import cc.ccwu.stash.common.service.facade.result.AuthProfileResult;
import cc.ccwu.stash.common.service.facade.result.AuthSessionResult;
import cc.ccwu.stash.common.service.facade.result.BaseResult;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private static final Pattern BEARER_PATTERN = Pattern.compile("^Bearer\\s+([A-Za-z0-9\\-_]+)$", Pattern.CASE_INSENSITIVE);

    private final AuthFacade authFacade;
    private final IdempotencyManager idempotencyManager;

    public AuthController(AuthFacade authFacade, IdempotencyManager idempotencyManager) {
        this.authFacade = authFacade;
        this.idempotencyManager = idempotencyManager;
    }

    @PostMapping("/register")
    public ResponseEntity<AuthSessionResult> register(
            @RequestBody(required = false) RegisterRequest req,
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey) {
        idempotencyManager.acquireOrThrow("auth.register", idempotencyKey);
        return ResponseEntity.status(201)
                .cacheControl(CacheControl.noStore())
                .body(authFacade.register(req));
    }

    @PostMapping("/login")
    public ResponseEntity<AuthSessionResult> login(@RequestBody(required = false) LoginRequest req) {
        return ok(authFacade.login(req));
    }

    @GetMapping("/me")
    public ResponseEntity<AuthProfileResult> me(
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        AuthUserDTO user = authFacade.resolveAuthUser(extractBearer(authorization));
        return ok(authFacade.me(user));
    }

    @PostMapping("/logout")
    public ResponseEntity<BaseResult> logout(
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        return ok(authFacade.logout(extractBearer(authorization)));
    }

    @PostMapping("/password")
    public ResponseEntity<BaseResult> changePassword(
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestBody(required = false) ChangePasswordRequest req) {
        AuthUserDTO user = authFacade.resolveAuthUser(extractBearer(authorization));
        return ok(authFacade.changePassword(user, req));
    }

    public static String extractBearer(String authorization) {
        if (authorization == null || authorization.isBlank()) {
            return "";
        }
        Matcher matcher = BEARER_PATTERN.matcher(authorization.trim());
        return matcher.matches() ? matcher.group(1) : "";
    }

    private <T> ResponseEntity<T> ok(T body) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(body);
    }
}
