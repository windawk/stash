# syntax=docker/dockerfile:1

FROM maven:3.9-eclipse-temurin-17-alpine AS builder
WORKDIR /build

ARG MAVEN_MIRROR_URL=""
RUN if [ -n "$MAVEN_MIRROR_URL" ]; then \
      mkdir -p /root/.m2 && \
      printf '<settings><mirrors><mirror><id>mirror</id><mirrorOf>central</mirrorOf><url>%s</url></mirror></mirrors></settings>\n' "$MAVEN_MIRROR_URL" > /root/.m2/settings.xml; \
    fi

COPY pom.xml ./pom.xml
COPY app/common/util/pom.xml ./app/common/util/pom.xml
COPY app/common/service/facade/pom.xml ./app/common/service/facade/pom.xml
COPY app/common/dal/pom.xml ./app/common/dal/pom.xml
COPY app/core/model/pom.xml ./app/core/model/pom.xml
COPY app/core/service/pom.xml ./app/core/service/pom.xml
COPY app/biz/shared/pom.xml ./app/biz/shared/pom.xml
COPY app/biz/service-impl/pom.xml ./app/biz/service-impl/pom.xml
COPY app/web/pom.xml ./app/web/pom.xml
COPY app/bootstrap/pom.xml ./app/bootstrap/pom.xml

RUN mvn -B -q dependency:go-offline

COPY app/ ./app/
RUN mvn -B -DskipTests clean package

FROM eclipse-temurin:17-jre-alpine
WORKDIR /app

RUN apk add --no-cache tzdata curl \
    && cp /usr/share/zoneinfo/UTC /etc/localtime \
    && echo "UTC" > /etc/timezone

COPY --from=builder /build/app/bootstrap/target/stash-bootstrap-*.jar /app/app.jar
COPY public/ /app/public/

ENV JAVA_OPTS="-Xms128m -Xmx320m -XX:+UseG1GC -Duser.timezone=UTC"
ENV STASH_PUBLIC_DIR="/app/public"

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD curl -fsS http://localhost:8080/api/health || exit 1

ENTRYPOINT ["sh", "-c", "java $JAVA_OPTS -jar /app/app.jar"]
