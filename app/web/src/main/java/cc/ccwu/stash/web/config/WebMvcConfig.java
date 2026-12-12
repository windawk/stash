package cc.ccwu.stash.web.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.CacheControl;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.ViewControllerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

import java.nio.file.Files;
import java.nio.file.Path;

@Configuration
public class WebMvcConfig implements WebMvcConfigurer {

    @Value("${stash.public-dir:./public}")
    private String publicDir;

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        Path resolved = resolvePublicDir();
        String location = resolved.toAbsolutePath().normalize().toUri().toString();
        if (!location.endsWith("/")) {
            location = location + "/";
        }
        registry.addResourceHandler("/**")
                .addResourceLocations(location, "classpath:/static/")
                .setCacheControl(CacheControl.noCache().mustRevalidate());
    }

    private Path resolvePublicDir() {
        Path configured = Path.of(publicDir);
        if (Files.isDirectory(configured)) {
            return configured;
        }
        Path parentFallback = Path.of("../../public");
        if (Files.isDirectory(parentFallback)) {
            return parentFallback;
        }
        return configured;
    }

    @Override
    public void addViewControllers(ViewControllerRegistry registry) {
        registry.addViewController("/").setViewName("forward:/index.html");
    }
}
