# 赣学实验室 Java 服务

适用于单台 Linux 主机的小规模试课。使用 Docker Compose v2、Bash、OpenSSL 和 htpasswd。安装目录只放这套服务，位于网站根目录之外。正式对外服务前应确认操作系统仍有安全更新，并安装必要补丁。

## 文件与首次初始化

在构建机的 `backend/` 执行 `./mvnw -ntp -Pprod -pl ruoyi-admin -am -Dmaven.test.skip=true package`。将以下文件复制到服务器的全新目录，保留 SQL 文件名、脚本的 LF 换行和中文 UTF-8 编码。

- 本目录的 `compose.yaml`、`prepare.sh`、`init-server.sh`、`api-location.conf`、`console.xml`。
- `backend/ruoyi-admin/target/ruoyi-admin.jar` 放在同一目录。
- 从 `backend/script/sql/` 复制到部署目录的 `sql/`，依次使用 `ry_vue.sql`、`ry_workflow.sql`、`ry_job.sql`、`ry_ai.sql`、`teaching.sql`、`teaching_slice.sql` 和 `teaching_topics.sql`。

首次在新目录中执行 `bash init-server.sh`。服务器本地生成请求密钥和管理员口令。账号为 `admin`，初始口令在 `private/initial-admin.pass`，由管理员读取并在首次登录后更换。只有 `private/request-public.b64` 中的公钥需提供给前端。不要将整个 private 目录提交到仓库或上传到 Vercel。

如使用外部密钥管理系统，可改由上层初始化程序调用 `bash prepare.sh` 并传入下列两个进程环境变量。避免在终端历史和日志中记录内容。

| 变量 | 用途 |
| --- | --- |
| `API_DECRYPT_PRIVATE_KEY` | 本次部署独有的 RSA 请求私钥，至少 2048 位，未加密 PKCS#8 DER 的单行 Base64。前端使用配套公钥。 |
| `ADMIN_PASSWORD_HASH` | 新管理员密码的 BCrypt 哈希，前缀 `$2a$`，工作因子 10 至 14。请单独保管密码。 |

脚本只准备配置。已有 `.env` 或 `private/` 时会停止。保留生成的项目名与目录权限，勿从外部设置 `COMPOSE_PROJECT_NAME` 或指定 `-p`。若上层程序已调用此脚本，直接使用已生成的配置。

## 启动与核验

确认本机 18080 空闲，并在部署目录执行。默认镜像为 MySQL 8.4、Redis 7.4 Alpine 和 Eclipse Temurin 21 JRE Jammy。为复现同一版部署，可将三者验证过的含 SHA256 摘要的镜像地址分别写入 `.env` 中的 `MYSQL_IMAGE`、`REDIS_IMAGE`、`JRE_IMAGE`，保留原有项目名。

```sh
docker compose -f compose.yaml config --quiet
docker compose -f compose.yaml up -d
docker compose -f compose.yaml ps
curl -fsS http://127.0.0.1:18080/teaching/lesson/published
```

首次启动在独立空卷中载入 300 节内置课，替换管理员口令，停用示例账号，仅保留 PC 账号密码登录。初始化完成后数据库就绪检查才会放行 API。若失败，检查 `docker compose -f compose.yaml logs --tail 60 mysql api`，不要删卷或重跑初始化。程序启动完成后核对响应的业务码为 200，并验证验证码、管理员登录和编辑权限。

## Vercel 学生课堂自动发布

将 `ganxue-classroom` 关联到 GitHub 仓库 `youzhicong/teaching`，生产分支为 `main`，根目录为仓库根目录，Node.js 选 24。此项目不要设置 `GANXUE_API_ORIGIN` 或管理端密钥。Vercel 按 `vercel.ts` 使用仓库锁定的 pnpm 版本执行 `build:classroom`，成功后在原网址发布 `dist`。

学生版每次从同一提交的三份教学 SQL 提取公开课例并校验封面。数据库中单独编辑的内容不会自动同步。发布后检查首页、`/high-school`、`/lessons.json` 和一节互动实验，确认 `/auth/login` 返回 404。若需回退，在 Vercel 的部署列表选择之前可用的生产版本回滚。

## 完整站的 Vercel 配置与原域名切换

1. 先记录原网站的 A、AAAA、CNAME、TTL 和线路，备份原站配置、文件与数据库。为后端选一个未占用的子域名，解析至服务器并部署该子域名的有效 HTTPS 证书。不要改动邮件和域名验证记录。
2. 将 `api-location.conf` 放在 Nginx 可读的配置目录，在独立的接口域名 HTTPS server 块内 include。通过 `nginx -t` 后再平滑加载。Nginx 将无前缀的接口转发到 `127.0.0.1:18080`。数据库、缓存和 18080 无需在云防火墙放行。
3. Vercel 导入本仓库 main 分支，根目录为仓库根，预设为 Vite，Node.js 使用 24。设置 `GANXUE_API_ORIGIN` 为接口域名的 HTTPS 地址，不带路径。设置 `VITE_GLOB_RSA_PUBLIC_KEY` 为上一步生成的单行公钥。`vercel.ts` 负责去除 `/prod-api` 前缀。若实例构建环境未提供 Corepack，须先启用项目固定的 pnpm 版本。
4. 用 Vercel 默认网址检查 `/`、`/high-school.html`、`/teaching/lesson`。核对公开接口能读取 300 节初始课，确认未登录不能读取管理列表或编辑课例，再测试验证码、登录、课例管理及退出。此处只代理教学所需接口，跨云部署关闭带查询串令牌的 SSE，保留消息列表。不开放接口文档、监控、工作流、任务、AI、外部对象存储及短信接口。
5. 验证通过后，将原站使用的域名添加到 Vercel，按项目实际给出的目标替换对应网站解析。核对 HTTPS 和返回内容。保留旧站和备份，若验证失败，恢复原记录与 TTL。

MySQL、Redis 均使用内部网络独立持久卷。容器内存上限分别为 448、96、928 MiB（数据库、缓存、API），Java 堆上限为 460 MiB。请留意主机剩余内存和容器重启次数。定期备份数据库、`.env` 和 `private/`，对备份加密。仅更新 JAR 时保留配置和数据卷，原子替换文件后执行 `docker compose -f compose.yaml up -d --no-deps --force-recreate api`。已有数据库不会自动运行新 SQL。
