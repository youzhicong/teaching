#!/usr/bin/env bash
# 在独立目录执行一次。凭据只生成在服务器，不经浏览器、Git 或构建日志传递。
set +x
set -Eeuo pipefail
set -C
umask 077
cd -- "$(dirname -- "$0")"

[[ ! -e private && ! -e .env ]] || { echo '此目录已初始化，不能覆盖。' >&2; exit 1; }
for tool in openssl htpasswd; do
  command -v "$tool" >/dev/null || { echo "缺少 $tool，请先安装。" >&2; exit 1; }
done

# 仅使用 ASCII 口令，转换成与本项目 Hutool BCrypt 匹配的标记。
password="Gx9$(openssl rand -hex 10)"
hash=$(printf '%s\n' "$password" | htpasswd -niBC 12 admin | sed 's/^admin:\$2y\$/\$2a\$/')
key=$(openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 2>/dev/null |
  openssl pkcs8 -topk8 -nocrypt -outform DER | openssl base64 -A)
public=$(printf '%s' "$key" | openssl base64 -d -A |
  openssl pkey -inform DER -pubout -outform DER | openssl base64 -A)

API_DECRYPT_PRIVATE_KEY="$key" ADMIN_PASSWORD_HASH="$hash" bash prepare.sh
printf '%s\n' "$password" > private/initial-admin.pass
printf '%s\n' "$public" > private/request-public.b64
unset password hash key
echo '初始管理员口令保存在 private/initial-admin.pass，请由管理员登录后更换。'
echo 'Vercel 的 VITE_GLOB_RSA_PUBLIC_KEY 只填写 private/request-public.b64 中的公钥。'
