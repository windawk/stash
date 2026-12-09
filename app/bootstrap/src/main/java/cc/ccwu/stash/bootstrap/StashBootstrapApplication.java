package cc.ccwu.stash.bootstrap;

import org.mybatis.spring.annotation.MapperScan;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.env.Environment;

@SpringBootApplication(scanBasePackages = "cc.ccwu.stash")
@MapperScan("cc.ccwu.stash.common.dal.daointerface")
public class StashBootstrapApplication {

    private static final Logger LOG = LoggerFactory.getLogger(StashBootstrapApplication.class);

    private final Environment environment;

    public StashBootstrapApplication(Environment environment) {
        this.environment = environment;
    }

    public static void main(String[] args) {
        SpringApplication.run(StashBootstrapApplication.class, args);
    }

    @EventListener(ApplicationReadyEvent.class)
    public void onReady() {
        String port = environment.getProperty("local.server.port", environment.getProperty("server.port", "8080"));
        LOG.info("Stash server ready -> http://localhost:{}/  (health: http://localhost:{}/api/health)", port, port);
    }
}
