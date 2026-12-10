package cc.ccwu.stash.web.controller;

import cc.ccwu.stash.common.service.facade.api.AuthFacade;
import cc.ccwu.stash.common.service.facade.dto.AuthUserDTO;
import cc.ccwu.stash.common.util.error.ErrorCodeEnum;
import cc.ccwu.stash.common.util.exception.BizException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.FileSystemResource;
import org.springframework.core.io.Resource;
import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.TimeUnit;
import java.util.regex.Pattern;

@RestController
@RequestMapping("/api/media")
public class MediaController {

    private static final long MAX_BYTES = 5L * 1024 * 1024;
    private static final Pattern SAFE_FILENAME = Pattern.compile("^[a-zA-Z0-9_-]{8,80}\\.(jpg|jpeg|png|webp|gif)$");

    private final AuthFacade authFacade;
    private final Path uploadDir;

    public MediaController(AuthFacade authFacade,
                           @Value("${stash.upload-dir:./uploads}") String uploadDir) {
        this.authFacade = authFacade;
        this.uploadDir = Paths.get(uploadDir).toAbsolutePath().normalize();
    }

    @PostMapping("/upload")
    public ResponseEntity<Map<String, Object>> upload(
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestParam("file") MultipartFile file) {
        AuthUserDTO user = authFacade.resolveAuthUser(AuthController.extractBearer(authorization));
        if (user == null) {
            throw new BizException(ErrorCodeEnum.UNAUTHORIZED, "请先登录后上传");
        }
        if (file == null || file.isEmpty()) {
            throw new BizException(ErrorCodeEnum.PARAM_INVALID, "请选择图片文件");
        }
        if (file.getSize() > MAX_BYTES) {
            throw new BizException(ErrorCodeEnum.PARAM_INVALID, "图片大小不能超过 5MB");
        }

        String ext = resolveExtension(file.getContentType(), file.getOriginalFilename());
        if (ext == null) {
            throw new BizException(ErrorCodeEnum.PARAM_INVALID, "仅支持 JPG、PNG、WebP、GIF 图片");
        }

        try {
            Files.createDirectories(uploadDir);
            String filename = "img_" + System.currentTimeMillis() + "_"
                    + UUID.randomUUID().toString().replace("-", "").substring(0, 12) + "." + ext;
            Path target = uploadDir.resolve(filename).normalize();
            if (!target.startsWith(uploadDir)) {
                throw new BizException(ErrorCodeEnum.PARAM_INVALID, "非法文件路径");
            }
            file.transferTo(target);
            return ResponseEntity.ok()
                    .cacheControl(CacheControl.noStore())
                    .body(Map.of(
                            "ok", true,
                            "url", "api/media/" + filename
                    ));
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to store uploaded photo", ex);
        }
    }

    @GetMapping("/{filename}")
    public ResponseEntity<Resource> serve(@PathVariable("filename") String filename) {
        if (filename == null || !SAFE_FILENAME.matcher(filename).matches()) {
            return ResponseEntity.notFound().build();
        }
        Path target = uploadDir.resolve(filename).normalize();
        if (!target.startsWith(uploadDir) || !Files.isRegularFile(target)) {
            return ResponseEntity.notFound().build();
        }
        MediaType mediaType = mediaTypeFor(filename);
        return ResponseEntity.ok()
                .contentType(mediaType)
                .cacheControl(CacheControl.maxAge(365, TimeUnit.DAYS).cachePublic().immutable())
                .body(new FileSystemResource(target));
    }

    private String resolveExtension(String contentType, String originalFilename) {
        if (contentType != null) {
            String ct = contentType.toLowerCase();
            if (ct.contains("jpeg") || ct.contains("jpg")) return "jpg";
            if (ct.contains("png")) return "png";
            if (ct.contains("webp")) return "webp";
            if (ct.contains("gif")) return "gif";
        }
        if (originalFilename != null) {
            String lower = originalFilename.toLowerCase();
            if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "jpg";
            if (lower.endsWith(".png")) return "png";
            if (lower.endsWith(".webp")) return "webp";
            if (lower.endsWith(".gif")) return "gif";
        }
        return null;
    }

    private MediaType mediaTypeFor(String filename) {
        String lower = filename.toLowerCase();
        if (lower.endsWith(".png")) return MediaType.IMAGE_PNG;
        if (lower.endsWith(".gif")) return MediaType.IMAGE_GIF;
        if (lower.endsWith(".webp")) return MediaType.parseMediaType("image/webp");
        return MediaType.IMAGE_JPEG;
    }
}
