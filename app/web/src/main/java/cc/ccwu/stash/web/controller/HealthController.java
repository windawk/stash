package cc.ccwu.stash.web.controller;

import cc.ccwu.stash.common.service.facade.api.HealthFacade;
import cc.ccwu.stash.common.service.facade.result.HealthResult;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class HealthController {

    private final HealthFacade healthFacade;

    public HealthController(HealthFacade healthFacade) {
        this.healthFacade = healthFacade;
    }

    @GetMapping("/health")
    public ResponseEntity<HealthResult> health() {
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(healthFacade.check());
    }
}
