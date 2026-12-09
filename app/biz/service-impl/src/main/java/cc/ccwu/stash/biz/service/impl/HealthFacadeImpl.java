package cc.ccwu.stash.biz.service.impl;

import cc.ccwu.stash.common.service.facade.api.HealthFacade;
import cc.ccwu.stash.common.service.facade.result.HealthResult;
import cc.ccwu.stash.core.service.repository.UserRepository;
import org.springframework.stereotype.Service;

@Service
public class HealthFacadeImpl implements HealthFacade {

    private final UserRepository userRepository;

    public HealthFacadeImpl(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @Override
    public HealthResult check() {
        userRepository.ping();
        return new HealthResult("stash-java", System.currentTimeMillis());
    }
}
