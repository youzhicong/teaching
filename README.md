# 赣学实验室

面向江西初高中课堂的 3D 教学演示项目。首批含数学、物理、化学、语文、政治、历史、生物七科共 15 个课例，每科都覆盖初中和高中。当前只覆盖示范主题，尚未按教材逐册收录所有实验。

| 目录 | 内容 |
| --- | --- |
| [backend](./backend) | **Java 后端**，RuoYi-Vue-Plus 6.1.0，IDEA 直接打开 [backend/pom.xml](./backend/pom.xml) |
| [backend/ruoyi-admin](./backend/ruoyi-admin/src/main/java/org/dromara/DromaraApplication.java) | Spring Boot 启动入口 |
| [backend/ruoyi-modules/ruoyi-system](./backend/ruoyi-modules/ruoyi-system/src/main/java/org/dromara/system/controller/system/EduLessonController.java) | 课例接口、服务与数据库映射 |
| [backend/script/sql/teaching.sql](./backend/script/sql/teaching.sql) | 课例表、首批内容及权限菜单 |
| [src/lab](./src/lab) | **学生端**，Vue 3 与 Three.js 模型、课堂操作和自测 |
| [src/views/teaching/lesson](./src/views/teaching/lesson/index.vue) | **教师端**，Bell Plus 与 Antdv Next 的课例管理页面 |
| [scripts/start-lab.ps1](./scripts/start-lab.ps1) | Windows 本地启动脚本 |

## 本地演示

需准备 JDK 21、Node.js 22.20 或 24、pnpm 11.2.2、PowerShell 7、MySQL 8.4。默认从 `C:\Program Files\MySQL\MySQL Server 8.4\bin` 取程序，如安装路径不同，设置环境变量 `MYSQL_BIN`。在项目根目录的 PowerShell 7 终端执行以下命令。

```powershell
.\scripts\start-lab.ps1
```

首次运行会下载并校验本地 Redis、初始化独立 MySQL 实例、导入表、通过 Maven Wrapper 生成后端运行包并安装前端依赖。后续执行会复用本项目的数据与服务。若修改后端代码，在退出本项目的后端后执行 `.\scripts\start-lab.ps1 -Rebuild`。只启动数据服务和后端可用 `-BackendOnly`。前端也可在根目录单独执行 `pnpm dev`。

- [实验大厅](http://127.0.0.1:5666/) 可免登录使用，支持学段、学科、搜索、收藏和浏览记录。收藏与历史仅存于当前浏览器。
- [教师课例管理](http://127.0.0.1:5666/teaching/lesson) 使用若依本地初始账号 `admin`，密码 `admin123`。登录后进入「教学管理 → 实验课例」，可调整标题、教材参考、导学语与发布状态。保存后刷新大厅即可看到变化。
- [公开课例接口](http://127.0.0.1:8080/teaching/lesson/published) 通过前端 `/dev-api` 代理访问。管理接口需要登录及菜单权限。
- MySQL 使用 `127.0.0.1:33307` 的 `teaching_lab`，Redis 使用 `127.0.0.1:16379`。数据、口令、进程编号和控制台日志存于本地 `.runtime`，不提交到 Git。请保护并备份该目录，不要将本地演示环境暴露到公网。
- 演示中关闭了未配置的 Snail AI、工作流和不适配的代码生成菜单。原项目代码保留在仓库内。

## 课堂与验证

- 直接进入[正方体输入答题](http://127.0.0.1:5666/?mode=challenge#slice)或[杠杆输入答题](http://127.0.0.1:5666/?mode=challenge#lever)。学生在「我的答案」填写数字、图形名称或刻度，可在「我的思路」解释原因。提交后拖动模型或输入参数，再点「验证结果」。
- 老师可用「把本题发给全班」，也可在[师生互动](http://127.0.0.1:5666/?mode=discussion#slice)自行出题。学生可在讲台上轮流选择「同屏作答 → 动手实验」，或由老师点「打开学生页」在本机另一个窗口体验。
- 学生页从老师出题时的模型开始。学生可以拖动截面、移动钩码、输入参数，用「填入实验结果」记录一次测量，补充思路后提交。勾选「附上当前模型」会随文字发送提交时的参数和视角，不会连续上传操作过程。
- 「本题模型」按附带模型的发言份数统计。老师点「查看实验」，可对照原题和学生提交，调整模型后用「老师回复 → 附上当前演示」把提示发回该学生。学生点「查看老师演示」继续实验。挑战题的回答如「五边形，因为经过五个面」可以带入对应关卡验证。
- 在本机开发服务上选择「邀请学生扫码 → 开启局域网扫码」，学生用同一可信局域网的设备扫码加入。电脑和手机需要能互访。手机通过临时 HTTP 端口访问独立作答页，不开放管理后台。只使用组名或昵称，老师投屏时可展示发言。点击「关闭局域网入口」停止手机访问。
- 跨设备互动由本机 Vite 开发服务临时转发，不写入数据库。结束互动、开发服务重启或老师页面断开超过 30 分钟后清空问答。离线课件和静态部署支持同屏提问、回答和点评。
- [正方体截面与外接球](http://127.0.0.1:5666/#slice) 支持拖动橙色截面、旋转、分开两块对照、投影和测量。点「播放讲解」可依次观察切角、平移、过中心、拆分求积和外接球。朗读使用浏览器提供的中文语音。
- [杠杆的平衡条件](http://127.0.0.1:5666/#lever) 支持拖动钩码、增减重量、对照水平时力矩。倾斜动画只示意转动方向。
- 两节互动课都用 Three.js 做空间计算，用 Canvas 绘制，支持鼠标、触控及键盘方向键。选择「动手挑战」后先猜想，再操作验证，每节课三关。
- 在根目录安装依赖后运行 `node scripts/export-classroom.mjs`，可导出 `课件/数学与物理互动课堂.html`。双击打开，点左上角「实验大厅」可在两节课之间切换。课件自带教学内容和背景，无需启动服务或联网。离线收藏只在本次打开期间生效。

其他课例可使用支持 WebGL 2 的 Chrome 或 Edge，拖动旋转，滚轮或双指缩放，拖动右侧滑块更改参数。图形加速不可用时显示静态模型预览。语文、历史和政治采用课堂情境，建筑、水位、人物路线等均为示意。

版本参考[南昌市教学用书选用通知](https://www.nc.gov.cn/ncszf/jyxxa/202411/b69be7b1c1f64c99a9dde965ccecea17.shtml)、[南昌市西湖区公布的教材信息](https://xhq.nc.gov.cn/xhqrmzf/gggs/202407/87b9926c09b14c919bc51b61cb31a203.shtml)与[南昌市公开课例中的教材版本](https://edu.nc.gov.cn/ncjyj/xjzx/202512/dc946778706b4f37a007817b286bf160/files/附件2%20：2025年南昌市AI赋能教育应用成果展示活动（复习作业）获奖名单.pdf)。不同学校、年级和学年可能使用不同版本，需依据实际课本复核。水分子键角等知识为拓展观察内容。

- `pnpm exec vitest run --dom src/lab` 检查模型、截面裁剪与面积、杠杆平衡、单摆公式和水分子键角。
- `node scripts/check-lab.mjs` 使用 Chrome 检查运行中的本地课堂，按初始目录覆盖七科两个学段。
- 导出离线课件后，`node scripts/check-discussion.mjs` 在本机检查两个独立学生窗口、老师回复、换题、结束课堂及断网同屏作答。
- `node scripts/lab-previews.mjs` 从运行中的 Three.js 模型重新渲染卡片预览到 `public/models`。

## 上游项目

前端基于 [Bell Plus](https://gitee.com/dapppp/bell-plus) 的 `2a2105c`，后端基于 [RuoYi-Vue-Plus 6.X](https://gitee.com/dromara/RuoYi-Vue-Plus/tree/6.X/) 的 `835246e`。保留各自的 [前端许可](./LICENSE) 与 [后端许可](./backend/LICENSE)。下文为上游前端说明。

## 置顶说明

当前分支只适配**后端v6版本** v5版本前往[gitee地址](https://gitee.com/dapppp/ruoyi-plus-vben5)

最低需要使用`node版本>22`

## 简介

基于 [vben5.7版本](https://github.com/vbenjs/vue-vben-admin)重构 使用[antdv-next](https://www.antdv-next.cn/index-cn)作为基础组件库

对应后端项目:

分布式 [RuoYi-Vue-Plus](https://gitee.com/dromara/RuoYi-Vue-Plus/tree/6.X/)

微服务 [RuoYi-Cloud-Plus](https://gitee.com/dromara/RuoYi-Cloud-Plus/tree/6.X/)

## 预览

admin 账号: admin admin123

[预览地址点这里](http://vben5.dapdap.top)

## 重构部分

- 由`monorepo`改为单仓 注意安装依赖需要`-w`参数
- 原`packages`已经拆分到src下
- 移除`shadcn`等headless组件库 使用`antdv-next`/适配器重构
- 重构原`designToken`生成逻辑 改为由`antdv-next`派生
- 偏好设置功能做精简 主题只保留一个(light dark支持)
- 原oxc部分改回来`eslint+prettier` oxc还不稳定
- 移除`vaditor`(markdown编辑) 会加载到首屏资源占用
- 移除`codemirror`(代码块着色) 只是代码生成预览会用到 同样占用资源
- 移除`useVbenForm` 使用原生代替
- 移除`useVbenVxeGrid` 使用原生vxe代替 表格搜索表单也改为原生
- 移除二次封装的`echarts`

## 提升

- 安装依赖(pnpm i)速度提升 由于移除很多依赖 现在安装依赖部分只需要原来50%时间
- 构建速度提升 改为纯vite构建 自测原24S 现8S内
- 首屏加载速度提升 在gzip场景下 首屏只需要加载1.1M资源 目前8M带宽服务器 首屏1.2S

## 待办

- modal/drawer bugfix
- menu除侧边模式 其他模式的支持

## 浏览器支持(dist)

由于使用了`tailwind v4` 只支持较新的浏览器

| 浏览器          | 最低版本要求                           |
| --------------- | -------------------------------------- |
| Google Chrome   | 111 (2023年3月发布)                    |
| Mozilla Firefox | 128 (2024年7月发布)                    |
| Apple Safari    | 16.4 (2023年3月发布)                   |
| Microsoft Edge  | 111 (基于Chromium，与Chrome版本号同步) |
