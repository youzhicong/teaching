# 基于vben5.7版本(被一万行改坏的提交记录前)开发

## 版本对应

| 前端 | 后端 | 引擎/服务 |
| --- | --- | --- |
| 1.1.0 | RuoYi-Vue-Plus `6.1.0`（`future/6.X` 分支） | warm-flow 2.1.1、SnailJob、SnailAI |

- 当前分支（`feat/dev`）对齐后端 6.1.0，菜单、接口、工作流（含事件等待/定时任务、催办、流程监控）均已同步。
- 注册、邮箱登录、demo 示例接口、`/custom/deploy/message` 明确不对接，详见 `AGENTS.md`。

## 更新记录

### 1.1.0（2026-11-20）

- 对齐后端 RuoYi-Vue-Plus 6.1.0（warm-flow 2.1.1）：补全工作流事件等待/定时任务管理页，接入催办、流程监控
- 依赖升级至最新稳定版：catalog 更新 77 个包。`typescript` 保留 6.0.3（vue-tsc 不支持 TS 7）；`vue` 3.5.45、`vxe-table` 4.24.2、`vxe-pc-ui` 4.21.4 因未满 24 小时供应链策略暂留上一稳定版
- 适配 @vueuse/core 15：WebSocket 心跳由 `interval` 改为 `scheduler` + `useIntervalFn`
- 适配 `vue/require-valid-default-prop`：`defineModel` 数组默认值改为工厂函数
- `pnpm-lock.yaml` 纳入版本管理
- 新增 `AGENTS.md`：项目约定、后端功能同步现状、依赖升级约束

### 1.0.0（重构版本）

#### 重构部分

- 由`monorepo`改为单仓 注意安装依赖需要`-w`参数
- 原`packages`已经拆分到src下
- 移除`shadcn`等headless组件库  使用`antdv-next`/适配器重构
- 重构原`designToken`生成逻辑 改为由`antdv-next`派生
- 偏好设置功能做精简 主题只保留一个(light dark支持)
- 原oxc部分改回来`eslint+prettier` oxc还不稳定
- 移除`vaditor`(markdown编辑) 会加载到首屏资源占用
- 移除`codemirror`(代码块着色) 只是代码生成预览会用到 同样占用资源
- 移除`useVbenForm` 使用原生代替
- 移除`useVbenVxeGrid` 使用原生vxe代替 表格搜索表单也改为原生
- 移除二次封装的`echarts`

#### 提升

- 安装依赖(pnpm i)速度提升  由于移除很多依赖 现在安装依赖部分只需要原来50%时间
- 构建速度提升 移除了之前的turbo 改为纯vite构建 自测原24S 现8S内
- 首屏加载速度提升 在gzip场景下 首屏只需要加载1.2M资源 实测目前6M带宽服务器 首屏1.2S 3M服务器2.2S
