# Build stage
FROM maven:3.9.9-eclipse-temurin-17 AS builder
WORKDIR /app

# Usar mirror oficial de Google para Maven Central (evita bloqueos/rate-limit de repo.maven.apache.org en builders cloud)
RUN mkdir -p /root/.m2 && printf '<settings xmlns="http://maven.apache.org/SETTINGS/1.0.0">\n  <mirrors>\n    <mirror>\n      <id>google-maven-central</id>\n      <name>GCS Maven Central Mirror</name>\n      <url>https://maven-central.storage-download.googleapis.com/maven2</url>\n      <mirrorOf>central</mirrorOf>\n    </mirror>\n  </mirrors>\n</settings>\n' > /root/.m2/settings.xml

COPY pom.xml ./
RUN mvn dependency:go-offline -B -U

COPY src ./src
RUN mvn clean package -Dmaven.test.skip=true -B

# Runtime stage (ligero para contenedores Free de 512 MB RAM)
FROM eclipse-temurin:17-jre-jammy
WORKDIR /app

COPY --from=builder /app/target/*.jar app.jar

EXPOSE 8080

ENTRYPOINT ["sh", "-c", "java -XX:+UseContainerSupport -XX:MaxRAMPercentage=70.0 -XX:+UseSerialGC -Dserver.port=${PORT:-8080} -jar app.jar"]
