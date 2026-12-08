# 搬家装箱记（Cloudflare Workers + D1 云同步版）

轻量、离线可用、支持多设备/家人实时云同步的手机端搬家物品记录工具（PWA）。

## 架构

- **前端（`public/`）**：纯原生 HTML/CSS/JS PWA，手机单手操作优化、秒搜高亮定位、批量录入（支持 `护肤品*2`）、房间筛选、拆箱打卡、JSON/CSV/纯文本导入导出。
- **后端（`src/worker.js`）**：Cloudflare Workers（Static Assets + `/api/*` REST API）。
- **数据库（Cloudflare D1）**：`moving-inventory-db`（`migrations/0001_init.sql`），按 6 位同步码隔离空间，支持多台手机通过链接 `?space=XXXXXX` 实时共享同一份搬家清单。

## 本地开发与部署

```bash
# 应用 D1 数据库迁移（远程生产库）
wrangler d1 migrations apply moving-inventory-db --remote

# 部署 Workers + Static Assets
wrangler deploy
```

## 线上地址

- Cloudflare Workers：`https://moving-inventory.jiangshanjc.workers.dev`
- 健康检查：`https://moving-inventory.jiangshanjc.workers.dev/api/health`
