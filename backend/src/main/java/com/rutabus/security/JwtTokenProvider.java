package com.rutabus.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.SignatureAlgorithm;
import io.jsonwebtoken.security.Keys;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

import java.nio.charset.StandardCharsets;
import java.security.Key;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.Date;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.Function;

@Component
public class JwtTokenProvider {

    private static final Logger log = LoggerFactory.getLogger(JwtTokenProvider.class);

    @Value("${jwt.secret:}")
    private String jwtSecret;

    @Value("${jwt.expiration}")
    private long jwtExpirationInMs;

    @Autowired(required = false)
    private JdbcTemplate jdbcTemplate;

    private Key signingKey;
    private final Map<String, Long> invalidatedBeforeMs = new ConcurrentHashMap<>();

    @PostConstruct
    public void initKey() {
        if (StringUtils.hasText(this.jwtSecret)) {
            byte[] keyBytes = this.jwtSecret.getBytes(StandardCharsets.UTF_8);
            if (keyBytes.length < 32) {
                throw new IllegalStateException("JWT_SECRET debe tener al menos 32 bytes (256 bits).");
            }
            this.signingKey = Keys.hmacShaKeyFor(keyBytes);
        } else {
            // En desarrollo local sin variable JWT_SECRET, generar clave aleatoria efímera por arranque
            byte[] randomBytes = new byte[48];
            new SecureRandom().nextBytes(randomBytes);
            this.jwtSecret = Base64.getEncoder().encodeToString(randomBytes);
            this.signingKey = Keys.hmacShaKeyFor(this.jwtSecret.getBytes(StandardCharsets.UTF_8));
            log.warn("JWT_SECRET no definido: usando clave efímera aleatoria para esta sesión.");
        }
        initRevocationStore();
    }

    private void initRevocationStore() {
        if (jdbcTemplate == null) {
            return;
        }
        try {
            jdbcTemplate.execute("""
                CREATE TABLE IF NOT EXISTS jwt_user_revocations (
                    username VARCHAR(60) PRIMARY KEY,
                    invalidated_before_ms BIGINT NOT NULL
                )
                """);
            jdbcTemplate.query(
                    "SELECT username, invalidated_before_ms FROM jwt_user_revocations",
                    rs -> {
                        String u = rs.getString("username");
                        long ts = rs.getLong("invalidated_before_ms");
                        if (StringUtils.hasText(u) && ts > 0L) {
                            invalidatedBeforeMs.put(u, ts);
                        }
                    }
            );
        } catch (Exception e) {
            log.warn("No se pudo inicializar tabla persistente de revocación JWT: {}", e.getMessage());
        }
    }

    private Key getSigningKey() {
        return this.signingKey;
    }

    public String generateToken(String username, String role) {
        Map<String, Object> claims = new HashMap<>();
        claims.put("role", role);
        return createToken(claims, username);
    }

    private String createToken(Map<String, Object> claims, String subject) {
        Date now = new Date();
        Long lastCutoff = subject != null ? invalidatedBeforeMs.get(subject) : null;
        long issuedMs = (lastCutoff != null && now.getTime() <= lastCutoff)
                ? lastCutoff + 1
                : now.getTime();
        Date expiryDate = new Date(issuedMs + jwtExpirationInMs);
        claims.put("iatMs", issuedMs);

        return Jwts.builder()
                .setClaims(claims)
                .setSubject(subject)
                .setIssuedAt(now)
                .setExpiration(expiryDate)
                .signWith(getSigningKey(), SignatureAlgorithm.HS256)
                .compact();
    }

    public String getUsernameFromToken(String token) {
        return getClaimFromToken(token, Claims::getSubject);
    }

    public String getRoleFromToken(String token) {
        Claims claims = getAllClaimsFromToken(token);
        return claims.get("role", String.class);
    }

    public Date getExpirationDateFromToken(String token) {
        return getClaimFromToken(token, Claims::getExpiration);
    }

    public <T> T getClaimFromToken(String token, Function<Claims, T> claimsResolver) {
        final Claims claims = getAllClaimsFromToken(token);
        return claimsResolver.apply(claims);
    }

    private Claims getAllClaimsFromToken(String token) {
        return Jwts.parserBuilder()
                .setSigningKey(getSigningKey())
                .build()
                .parseClaimsJws(token)
                .getBody();
    }

    private Boolean isTokenExpired(String token) {
        final Date expiration = getExpirationDateFromToken(token);
        return expiration.before(new Date());
    }

    public void invalidateUserTokens(String username) {
        if (!StringUtils.hasText(username)) {
            return;
        }
        long now = System.currentTimeMillis() + 1;
        Long prev = invalidatedBeforeMs.get(username);
        if (prev != null && prev >= now) {
            now = prev + 1;
        }
        invalidatedBeforeMs.put(username, now);
        if (jdbcTemplate != null) {
            try {
                int updated = jdbcTemplate.update(
                        "UPDATE jwt_user_revocations SET invalidated_before_ms = ? WHERE username = ?",
                        now, username
                );
                if (updated == 0) {
                    jdbcTemplate.update(
                            "INSERT INTO jwt_user_revocations (username, invalidated_before_ms) VALUES (?, ?)",
                            username, now
                    );
                }
            } catch (Exception e) {
                log.warn("No se pudo persistir revocación JWT para {}: {}", username, e.getMessage());
            }
        }
    }

    public boolean isTokenRevoked(String token, String username) {
        if (!StringUtils.hasText(username)) {
            return false;
        }
        Long cutoff = invalidatedBeforeMs.get(username);
        if (cutoff == null && jdbcTemplate != null) {
            try {
                List<Long> rows = jdbcTemplate.queryForList(
                        "SELECT invalidated_before_ms FROM jwt_user_revocations WHERE username = ?",
                        Long.class,
                        username
                );
                cutoff = rows.isEmpty() ? 0L : Math.max(0L, rows.get(0));
                invalidatedBeforeMs.putIfAbsent(username, cutoff);
            } catch (Exception e) {
                log.debug("Consulta de revocación JWT omitida para {}: {}", username, e.getMessage());
            }
        }
        if (cutoff == null || cutoff <= 0L) {
            return false;
        }
        Claims claims = getAllClaimsFromToken(token);
        Number iatMsNum = claims.get("iatMs", Number.class);
        long issuedMs = iatMsNum != null
                ? iatMsNum.longValue()
                : (claims.getIssuedAt() != null ? claims.getIssuedAt().getTime() : 0L);
        return issuedMs < cutoff;
    }

    public Boolean validateToken(String token, UserDetails userDetails) {
        final String username = getUsernameFromToken(token);
        return (username.equals(userDetails.getUsername()) && !isTokenExpired(token) && !isTokenRevoked(token, username));
    }
}
