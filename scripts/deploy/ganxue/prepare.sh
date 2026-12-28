#!/usr/bin/env bash
# 仅在全新部署目录准备首次初始化文件，不启动任何服务。
set +x
set -Eeuo pipefail
set -C
umask 077
cd -- "$(dirname -- "$0")"

fail() {
  printf '%s\n' "$1" >&2
  exit 1
}

[[ ! -e private && ! -e .env && ! -L .env ]] || fail '已有部署配置，请保留原密钥和数据卷。'
[[ ! -v COMPOSE_PROJECT_NAME ]] || fail '请取消外部 COMPOSE_PROJECT_NAME，避免复用已有项目。'
[[ -v API_DECRYPT_PRIVATE_KEY && -v ADMIN_PASSWORD_HASH ]] || fail '缺少 API_DECRYPT_PRIVATE_KEY 或 ADMIN_PASSWORD_HASH。'
export -n API_DECRYPT_PRIVATE_KEY ADMIN_PASSWORD_HASH
[[ $ADMIN_PASSWORD_HASH =~ ^\$2a\$1[0-4]\$[./A-Za-z0-9]{53}$ ]] || fail '需要 BCrypt 2a 哈希，工作因子取 10 至 14。'
[[ $API_DECRYPT_PRIVATE_KEY =~ ^[A-Za-z0-9+/]+={0,2}$ ]] || fail '请求私钥须为一行 Base64。'
printf '%s' "$API_DECRYPT_PRIVATE_KEY" | openssl base64 -d -A |
  openssl pkcs8 -nocrypt -inform DER | openssl rsa -check -noout >/dev/null ||
  fail '无法读取 PKCS#8 RSA 请求私钥。'

sources=(ry_vue ry_workflow ry_job ry_ai teaching teaching_slice teaching_topics)
for name in "${sources[@]}"; do
  [[ -s sql/$name.sql ]] || fail "缺少 sql/$name.sql"
done
for file in compose.yaml console.xml ruoyi-admin.jar; do
  [[ -s $file && ! -L $file ]] || fail "缺少普通文件 $file"
done

# 父目录仅部署用户可进入，各容器只读挂载自己所需的文件。
chmod 0700 .
mkdir -m 0700 private
chmod 0644 ruoyi-admin.jar console.xml
project="ganxue_$(openssl rand -hex 8)"
db_password=$(openssl rand -hex 32)
redis_password=$(openssl rand -hex 32)
jwt_secret=$(openssl rand -hex 48)
monitor_password=$(openssl rand -hex 32)
# 登录只加密请求。CryptoFilter 启动仍校验响应公钥，故单独生成，不保存对应私钥。
response_public=$(openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 2>/dev/null |
  openssl pkey -pubout -outform DER | openssl base64 -A)

openssl rand -hex 32 > private/root.pass
printf '%s\n' "$db_password" > private/app.pass
cat > private/redis.conf <<EOF
requirepass $redis_password
maxmemory 40mb
maxmemory-policy noeviction
save ""
appendonly yes
appendfsync everysec
dir /data
EOF
cat > private/api.properties <<EOF
logging.config=file:/run/console.xml
server.port=8080
server.jetty.threads.max=72
spring.servlet.multipart.location=/tmp
spring.datasource.dynamic.datasource.master.url=jdbc:mysql://mysql:3306/ganxue?serverTimezone=Asia/Shanghai&characterEncoding=utf8&sslMode=REQUIRED&rewriteBatchedStatements=true&nullCatalogMeansCurrent=true
spring.datasource.dynamic.datasource.master.username=ganxue
spring.datasource.dynamic.datasource.master.password=$db_password
spring.datasource.dynamic.hikari.maxPoolSize=6
spring.datasource.dynamic.hikari.minIdle=1
spring.data.redis.host=redis
spring.data.redis.port=6379
spring.data.redis.password=$redis_password
redisson.threads=2
redisson.nettyThreads=2
redisson.singleServerConfig.connectionMinimumIdleSize=2
redisson.singleServerConfig.connectionPoolSize=8
redisson.singleServerConfig.subscriptionConnectionPoolSize=4
sa-token.jwt-secret-key=$jwt_secret
api-decrypt.enabled=true
api-decrypt.private-key=$API_DECRYPT_PRIVATE_KEY
api-decrypt.public-key=$response_public
captcha.enable=true
springdoc.api-docs.enabled=false
springdoc.swagger-ui.enabled=false
management.server.port=-1
management.endpoints.web.exposure.exclude=*
management.endpoints.jmx.exposure.exclude=*
management.endpoint.health.show-details=never
spring.boot.admin.client.enabled=false
spring.boot.admin.client.password=$monitor_password
warm-flow.enabled=false
snail-job.enabled=false
snail-ai.enabled=false
snail-ai.open-api.enabled=false
spring.ai.mcp.server.enabled=false
spring.ai.mcp.client.enabled=false
EOF

# 仅由官方 MySQL 镜像在空卷上执行。就绪标记必须在最后写入。
{
  printf 'USE ganxue;\nSET NAMES utf8mb4;\n'
  for name in "${sources[@]}"; do
    cat "sql/$name.sql"
    printf '\n'
  done
  cat <<SQL
UPDATE sys_user SET password='!', status='1', phone_number='', email='', avatar=NULL;
UPDATE sys_user SET password='$ADMIN_PASSWORD_HASH', status='0' WHERE user_name='admin';
UPDATE sys_client SET client_secret=HEX(RANDOM_BYTES(32)), grant_type='password',
    status=IF(client_key='pc','0','1');
UPDATE sys_config SET config_value='false' WHERE config_key='sys.account.registerUser';
UPDATE sys_config SET config_value=HEX(RANDOM_BYTES(10)) WHERE config_key='sys.user.initPassword';
UPDATE sys_oss_config SET status='N', access_key='', secret_key='';
UPDATE sj_system_user SET password='!';
UPDATE sai_user SET password='!';
REVOKE ALL PRIVILEGES ON ganxue.* FROM 'ganxue'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE ON ganxue.* TO 'ganxue'@'%';
CREATE TABLE deployment_ready (ready TINYINT NOT NULL CHECK (ready=1));
INSERT INTO deployment_ready SELECT
    (SELECT COUNT(*)=300 FROM edu_lesson)
    AND (SELECT COUNT(*)=1 FROM sys_user WHERE status='0' AND user_name='admin')
    AND (SELECT COUNT(*)=1 FROM sys_client WHERE status='0' AND client_key='pc');
SQL
} > private/init.sql
chmod 0444 private/{root.pass,app.pass,redis.conf,api.properties,init.sql}
printf 'COMPOSE_PROJECT_NAME=%s\n' "$project" > .env
printf '已准备独立项目 %s。请保管 .env 和 private/，不要将它们放入网站目录。\n' "$project"
