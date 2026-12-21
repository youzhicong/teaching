# AGENTS.md

给在本仓库工作的 AI/协作者的项目约定。改代码前先读这一份，再读相邻文件的现有写法。

## 项目定位

- `bell-plus`：基于 vue-vben-admin 5.7 重构的单仓项目，原来的 `packages/*` 已拆到 `src/` 下。
- UI 基座：`antdv-next` + 原生 `vxe-table` + `tailwind v4`；请求层为 `alova`（axios 适配器）。
- 对应后端 RuoYi-Vue-Plus 6.X（本机路径 `/Users/zhangdaipeng/java_space/plus-v6`），菜单、路由、权限码均由后端 `sys_menu` 下发。

## 环境与命令

- Node > 22，包管理只用 pnpm。
- 依赖安装/新增都在仓库根目录执行，新增依赖必须带 `-w`（如 `pnpm add xxx -w`）。
- 开发：`pnpm dev`，端口 `5666`，接口走 `/dev-api` 代理（不要改成 `/api`，会和 snail-ai 路径冲突）。
- 校验：`pnpm typecheck`、`pnpm lint`、`pnpm format`、`pnpm test:unit`。
- 不要为了确认代码去启动服务或执行打包构建。

## 依赖升级

- 版本统一写在 `pnpm-workspace.yaml` 的 `catalog:` 里，`package.json` 用 `catalog:` 引用，不要写死版本号。
- 检查过期：`pnpm catalog:check`（只列可升级项）、`pnpm catalog:check --all`、`--json` 输出机器可读结果。
- 升级目标取**最高稳定版**：脚本输出的 `major` / `minor` 字段是稳定版，`latest` 可能是 alpha/dev（例如 `prettier@4.0.0-alpha.0`、`typescript@7.1.0-dev.*`），不要直接拿 `latest` 写进 catalog。
- 供应链策略 `minimumReleaseAge`（24 小时）：发布不满 24h 的版本会被 lockfile 校验拒绝。不要为了升级去关闭或放宽策略，优先保留上一稳定版；确需放行才加入 `minimumReleaseAgeExclude`（pnpm 安装时会自动追加）。
- `typescript` 固定在 `6.0.3`：vue-tsc 3.x 不支持 TS 7（`typescript/lib/tsc` 导出已移除），等 vue-tsc 兼容后再升。
- 升级流程：改 catalog → `pnpm install`。若因供应链校验失败，删除 `pnpm-lock.yaml` 与 `node_modules/.pnpm/lock.yaml` 后重装，不要用关闭校验的方式绕过。
- 升级后必须跑 `pnpm typecheck` 和 `pnpm lint`，并与升级前基线对比，确认没有新增错误。仓库基线本身不是全绿，不能只看命令退出码。

## 目录

```
src/
├── api/            # 按后端模块分目录：index.ts（请求）+ model.d.ts（类型）
├── components/     # 业务组件；global/form.ts、table/、vxe-table/ 是通用基建
├── constants/      # DictEnum、常量
├── core/           # vben 内核（ui adapter、popup、preferences 等）
├── hooks/          # 应用级 hooks
├── layouts/        # 布局、头部通知
├── router/         # 仅 core/dashboard/profile 静态路由，业务路由由后端菜单生成
├── stores/         # Pinia，含消息推送 notify
├── utils/          # http（alova 实例）、dict、cn、file 等
└── views/          # 页面，路径与后端菜单 component 字段一一对应
```

## 页面约定

一个业务页面通常由同目录下几个文件组成：

```
views/system/post/
├── index.vue        # 页面骨架：搜索区 + VxeGrid + 工具栏
├── data.tsx         # 表格列定义（含单元格插槽渲染）
├── post-search.vue  # 搜索表单，defineExpose getValues/resetFields
└── post-drawer.vue  # 新增/编辑弹层
```

- 表格统一用原生 `VxeGrid` + `withDefaultVxeGridOptions()`，不要引入 `useVbenVxeGrid`。
- 表单统一用 `antdv-next` 的原生组件；需要默认 placeholder 时用 `@/components/global/form` 里的 `FormInput`、`FormSelect` 等。项目已移除 `useVbenForm`。
- 弹层/抽屉用 `useVbenModal` / `useVbenDrawer`（来自 `@/components`）。
- 页根组件用 `@/components` 的 `Page`。
- vxe 的 `ajax.query` 第二个参数（formValues）来源不可靠（刷新按钮、翻页都会透传异常值），取搜索条件必须走 `resolveQueryFormValues(searchFormRef, formValues)`。
- 分页参数固定 `pageNum` / `pageSize`，返回 `PageResult<T>`（见 `api/common.ts`）。

## API 约定

```ts
import { alovaInstance } from '@/utils/http';

enum Api {
  root = '/system/post',
  list = '/system/post/list',
}

export function postList(params?: PageQuery) {
  return alovaInstance.get<PageResult<Post>>(Api.list, { params });
}
```

- 路径用 `enum Api` 收敛，文件按后端模块放在 `api/<模块>/index.ts`，类型放同目录 `model.d.ts`。
- 会弹成功提示的写操作用 `postWithMsg` / `putWithMsg` / `deleteWithMsg`；普通请求不弹提示。
- 后端 `@ApiEncrypt` 对应的接口传第三参 `{ encrypt: true }`，不要自己手动加密。
- 文件导入用 `ContentTypeEnum.FORM_DATA`，导出统一走 `commonExport` / `useBlobExport`。

## 路由与权限

- 业务页面不需要写静态路由：后端菜单的 `component` 字段就是 `views` 下的相对路径（如 `system/post/index`）。新增页面必须同时在后端 `sys_menu` 加菜单。
- 按钮级权限用指令：`v-access:code="['system:post:add']"`。

## 字典与消息

- 字典类型常量在 `constants/dict-enum.ts`（`DictEnum`）；渲染用 `@/utils/render` 的 `renderDict` 或 `@/components/dict` 的 `DictTag`，不要手写 `if/else` 映射。
- 站内消息 / 通知 / 工作流消息走 SSE，入口在 `stores/notify` + `utils/message.ts`，头部组件只是消费方。

## 样式

- 优先 `tailwind v4` 原子类；类名拼接用 `cn()`（`@/utils/cn`），按分组多行写，不要拼成一行字符串。
- 不要为新页面新增独立 `.css/.scss` 文件；存量组件里的 `<style lang="scss">` 保持不动。
- 颜色/圆角等用设计 token（CSS 变量），不要写死十六进制。

## 导入

- 禁止在 `src/<dir>` 内部引用自身 barrel（如 `src/utils/x.ts` 里 `import { cn } from '@/utils'`），会形成循环依赖。用相对路径或深层路径（`@/utils/cn`）。
- 导入顺序交给 `pnpm lint` 的自动排序，不要手工调。

## 代码风格

- `if` 必须带括号并换行，不允许 `if (x) return`。
- 可读性优先；禁止三元套三元。
- 两个以上 `===` 判断改为 `[...].includes(x)`。
- 注释、提示文案用中文。
- 复用一个已有工具函数前先 grep 确认，不要写重复实现。

## 后端功能同步现状（2026-11-20 核对）

菜单级业务功能已全部同步，包括 6.1.0 的工作流事件等待/定时任务、催办、流程监控。**同步工作到此为止，不要再补下面这些功能。**

以下为「后端有接口、前端明确不对接」的项（已确认不需要）：

- 用户注册页：后端 `POST /auth/register` 与 `sys.account.registerUser` 开关存在，前端不做页面和入口。
- 邮箱验证码登录：后端支持 `grantType=email`，前端只保留密码/短信/第三方；短信登录页 `code-login.vue` 也不需要在登录页加入口。
- 后端 `ruoyi-demo` 的示例接口（ES、Redis、MQTT、邮件、短信、WebSocket、限流/队列、Sa-Token、Excel、i18n、敏感词、MCP 等）：演示性质，本身无菜单，不接。

同样不需要处理的遗留项：`forget-password.vue` 是占位页（后端无找回密码接口）；`dashboard/analytics` 为 mock 数据；`getAccessCodesApi` 调用的 `/auth/codes` 后端已不存在且无引用。
