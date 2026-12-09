package cc.ccwu.stash.web.filter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.UUID;

@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class TraceAndDigestFilter extends OncePerRequestFilter {

    private static final Logger HTTP_DIGEST = LoggerFactory.getLogger("STASH_HTTP_DIGEST");
    private static final String TRACE_HEADER = "X-Trace-Id";

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        String incoming = request.getHeader(TRACE_HEADER);
        String traceId = (incoming != null && !incoming.isBlank() && incoming.length() <= 64)
                ? incoming.trim()
                : UUID.randomUUID().toString().replace("-", "").substring(0, 16);

        MDC.put("traceId", traceId);
        response.setHeader(TRACE_HEADER, traceId);
        long startNs = System.nanoTime();
        try {
            filterChain.doFilter(request, response);
        } finally {
            if (request.getRequestURI().startsWith("/api/")) {
                long costMs = (System.nanoTime() - startNs) / 1_000_000L;
                HTTP_DIGEST.info("traceId={},method={},path={},status={},costMs={}",
                        traceId, request.getMethod(), request.getRequestURI(), response.getStatus(), costMs);
            }
            MDC.remove("traceId");
        }
    }
}
