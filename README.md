# Stash · 物品收纳与寻物助手

面向手机单手操作的物品收纳与寻物 PWA，后端采用 **Spring Boot 3 + MyBatis + MySQL 8 + Redis**，工程目录 1:1 对标**蚂蚁 SOFA 多模块分层规范**。

## 工程结构（SOFA 标准多模块）

```text
stash/
├── pom.xml                               # Maven 父工程
├── Dockerfile                            # 多阶段镜像构建
├── docker-compose.yml                    # MySQL + Redis + stash-app + 可选 cloudflared 隧道
├── public/                               # 移动端 PWA 前端静态资源
└── app/
    ├── common/
    │   ├── util/                         # stash-common-util：错误码、BizException、PBKDF2、工具类
    │   ├── dal/                          # stash-common-dal：DO、DAO 接口、sqlmap XML、Flyway SQL
    │   └── service/
    │       └── facade/                   # stash-common-service-facade：Facade 接口、强类型 Request/Result/DTO
    ├── core/
    │   ├── model/                        # stash-core-model：纯领域模型（BO）与领域枚举
    │   └── service/                      # stash-core-service：Repository、DO↔Model Converter、DomainService
    ├── biz/
    │   ├── shared/                       # stash-biz-shared：ServiceTemplate、Redis SessionManager、IdempotencyManager
    │   └── service-impl/                 # stash-biz-service-impl：FacadeImpl 业务编排与 Model↔DTO Converter
    ├── web/                              # stash-web：Controller（仅依赖 Facade）、TraceId Filter、全局异常处理
    └── bootstrap/                        # stash-bootstrap：唯一启动装配类、application.yml、i18n 与集成测试
```

### 核心工程实践
- **严格对象分层与单向依赖**：`DO (common-dal)` ↔ `Model/BO (core-model)` ↔ `DTO/Result (common-service-facade)`，全程零 `Map` 透传，`web` 层不感知 `dal` 与 `service-impl`。
- **ServiceTemplate + 摘要日志**：`STASH_HTTP_DIGEST` 与 `STASH_SERVICE_DIGEST` 统一采集 `traceId`、动作、错误码与耗时。
- **MyBatis 手写可控 SQL + Flyway**：`V1__init_stash_schema.sql` 自动建表，统一 UTC 毫秒时间戳，兼容 MySQL 8 与 OceanBase。
- **乐观锁 + 幂等防重 + 防越权**：`spaces.version` 防并发覆盖（`409 STASH_4091`），写接口支持 `Idempotency-Key` 防重，全链路校验空间归属与容器越权。
- **国际化错误码**：根据 `Accept-Language` 返回中/英双语提示（`messages_zh.properties` / `messages_en.properties`）。

---

## 本地开发与断点调试

```bash
# 运行全部 9 个模块编译与集成测试（H2 MySQL 模式，免外部依赖）
JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home mvn test

# 打包可执行 JAR（产出 app/bootstrap/target/stash-bootstrap-1.0.0-SNAPSHOT.jar）
JAVA_HOME=/opt/homebrew/opt/openjdk@17/libexec/openjdk.jdk/Contents/Home mvn -DskipTests package
```

在 Antigravity IDE 中直接按 `F5` 选择 **`Debug Stash Bootstrap (Local Spring Boot)`** 即可启动并在任意层打断点调试（需先启动本地 MySQL 和可选 Redis），访问 `http://127.0.0.1:8080`。

---

## 阿里云部署（Docker Compose + Cloudflare Tunnel）

```bash
cp .env.example .env
# 编辑 .env 设置 MySQL 密码及 CLOUDFLARED_TOKEN（隧道目标指向 http://stash-app:8080）
docker compose --profile tunnel up -d --build
```
