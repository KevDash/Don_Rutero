package com.rutabus.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

/**
 * Limita el tamaño máximo de cuerpos no-multipart (p. ej. JSON) antes de deserializarlos en memoria.
 */
@Component
public class JsonBodySizeLimitFilter extends OncePerRequestFilter {

    private static final long MAX_PUBLIC_BODY_BYTES = 512L * 1024L;
    private static final long MAX_ADMIN_BODY_BYTES = 5L * 1024L * 1024L;

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        String method = request.getMethod();
        if ("GET".equalsIgnoreCase(method) || "HEAD".equalsIgnoreCase(method) || "OPTIONS".equalsIgnoreCase(method)) {
            filterChain.doFilter(request, response);
            return;
        }
        String contentType = request.getContentType();
        if (contentType != null && contentType.toLowerCase().startsWith("multipart/")) {
            filterChain.doFilter(request, response);
            return;
        }

        String path = request.getRequestURI();
        long maxBytes = (path != null && path.startsWith("/api/admin"))
                ? MAX_ADMIN_BODY_BYTES
                : MAX_PUBLIC_BODY_BYTES;

        long contentLength = request.getContentLengthLong();
        if (contentLength > maxBytes) {
            writeTooLargeResponse(response);
            return;
        }

        HttpServletRequest boundedRequest = new BoundedBodyRequestWrapper(request, maxBytes);
        filterChain.doFilter(boundedRequest, response);
    }

    private void writeTooLargeResponse(HttpServletResponse response) throws IOException {
        response.setStatus(HttpStatus.PAYLOAD_TOO_LARGE.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        response.getWriter().write("{\"error\":\"El cuerpo de la solicitud excede el tamaño máximo permitido.\"}");
    }

    private static class BoundedBodyRequestWrapper extends HttpServletRequestWrapper {
        private final long maxBytes;

        BoundedBodyRequestWrapper(HttpServletRequest request, long maxBytes) {
            super(request);
            this.maxBytes = maxBytes;
        }

        @Override
        public ServletInputStream getInputStream() throws IOException {
            final ServletInputStream delegate = super.getInputStream();
            return new ServletInputStream() {
                private long readCount = 0;

                private void checkLimit(int newlyRead) throws IOException {
                    if (newlyRead > 0) {
                        readCount += newlyRead;
                        if (readCount > maxBytes) {
                            throw new IOException("El cuerpo de la solicitud excede el límite permitido.");
                        }
                    }
                }

                @Override
                public int read() throws IOException {
                    int b = delegate.read();
                    if (b != -1) {
                        checkLimit(1);
                    }
                    return b;
                }

                @Override
                public int read(byte[] b, int off, int len) throws IOException {
                    int n = delegate.read(b, off, len);
                    checkLimit(n);
                    return n;
                }

                @Override
                public boolean isFinished() {
                    return delegate.isFinished();
                }

                @Override
                public boolean isReady() {
                    return delegate.isReady();
                }

                @Override
                public void setReadListener(ReadListener readListener) {
                    delegate.setReadListener(readListener);
                }
            };
        }
    }
}
