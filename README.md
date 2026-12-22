# 赣学实验室

面向江西初高中课堂的 3D 教学演示项目。首批含数学、物理、化学、语文、政治、历史、生物七科共 15 个课例，每科都覆盖初中和高中。当前只覆盖示范主题，尚未按教材逐册收录所有实验。

| 目录 | 内容 |
| --- | --- |
| [backend](./backend) | **Java 后端**，RuoYi-Vue-Plus 6.1.0，IDEA 直接打开 [backend/pom.xml](./backend/pom.xml) |
| [backend/ruoyi-admin](./backend/ruoyi-admin/src/main/java/org/dromara/DromaraApplication.java) | Spring Boot 启动入口 |
| [backend/ruoyi-modules/ruoyi-system](./backend/ruoyi-modules/ruoyi-system/src/main/java/org/dromara/system/controller/system/EduLessonController.java) | 课例接口、服务与数据库映射 |
| [backend/script/sql/teaching.sql](./backend/script/sql/teaching.sql) | 课例表、首批内容及权限菜单 |
| [src/lab](./src/lab) | **课堂演示**，Vue 3 与 Three.js 模型、同屏操作和自测 |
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

### 一台电脑和投影仪上课

[实验大厅](http://127.0.0.1:5666/)中的 15 节课都默认进入电脑讲台。投屏后点「全屏授课」。学生在座位上讨论、举手回答，也可以轮流上台操作鼠标和键盘。老师可代录口头回答。学生无需自备设备、注册或联网。

1. 在「老师提问」输入问题或点「换一道题」。选全班组数，可自定义各组名称。点「猜想墙」，让学生轮流发言。在右侧「先猜一猜」输入回答，按 Enter 自动换组。点「盖住卡片」同时遮住卡片和右侧的回答，再点「展示猜想」一起讨论。
2. 点某张卡片切回该组，点「带入实验台，动手验证」。点「板书」圈画，点「结束板书」继续操作。填写「实验观察与解释」，用「揭晓结果」核对数据。每组发言按题目文字分别保存，改题后可在猜想墙点「回看问题」找回原题。
3. 点「记录本次实验」保存画面、参数和回答。点「去点评」写下追问，再请「下一组上台」。打开「实验记录」可复现实验。「全班对照」汇总每次读数。记录两次后，点「双组同屏」选择要对比的两次实验，浅黄色标出不同的读数。可以先隐藏读数，让学生根据画面判断。
4. 下课前在「实验记录」点「本课报告 ↓」保存独立 HTML，含本课各道题的发言、实验截图、读数和点评，也包含未做实验的组。用浏览器打开报告，按 Ctrl + P 打印或另存为 PDF。「导出表格 ↓」单独保存已记录的实验数据为 CSV。
5. 回答与实验记录按课例暂存在当前标签页，刷新可恢复。关闭标签页前请先导出。浏览器空间不足时，截图可能无法在刷新后恢复。换班前点「清空记录」并确认，当前课例的回答、组名、实验和点评将一起清空。

**[杠杆示范](http://127.0.0.1:5666/#lever)**　左侧 6 cm 挂 2 个钩码，右侧 8 cm 挂 1 个。先观察哪边下沉。点「扶平」，请学生把右侧钩码拖到 12 cm，再点「松手」。水平平衡时两侧力矩都是 6 N·cm。也可点「从空台开始 → 装上杠杆」，观察指针，调节右端螺母让空杆水平，再挂钩码。点孔挂码，同孔再点叠加，同侧换孔移动整串，右键取下一个。也可用下方加减按钮和刻度输入框操作。

杠杆每格 2 cm，单个钩码 50 g，每侧一个挂点、最多 4 个。取重力加速度 10 N/kg。程序根据力矩、转动惯量、阻尼和限位模拟运动。读数按水平位置比较，扶平时和摆动中不能记录。阻尼和倾角用于演示，未经实物仪器标定。点「正视」便于读数。

**[截面示范](http://127.0.0.1:5666/#slice)**　点「慢放切割」让截面向中心平移，学生喊停时点「暂停切割」。学生可拖动橙色截面、旋转正方体，或输入偏移和棱长。自由斜切可以改变横向斜率。回到对角切中心后可观察正六边形、六等分或外接球。

这两课点「自由探索与挑战」可进入原有讲解、同屏问答和三关练习。也可直接进入[数学挑战](http://127.0.0.1:5666/?mode=challenge#slice)或[物理挑战](http://127.0.0.1:5666/?mode=challenge#lever)。练习中的「师生互动」支持提交文字与模型、同屏回复和带入验证。点「讲台实验」回到课堂记录。

### 七科上台任务

其余 13 节课在实验台上点「3D 观察」可以旋转模型，滚轮缩放。点「上台操作」回到操作图。支持 WebGL 2 的 Chrome 或 Edge 能运行 3D 观察，图形加速不可用时自动回到同屏任务。下方的参数和学生的回答会随记录保存。复现时恢复记录时的操作图或 3D 视角和板书。板书按画面比例定位，改变投影窗口比例后位置可能有偏差。

| 学科 | 上台操作 | 全班讨论 |
| --- | --- | --- |
| 数学 | [圆锥量杯](http://127.0.0.1:5666/#cone)逐杯倒水。[勾股拼图](http://127.0.0.1:5666/#square)调整两条直角边，点「并排对照」 | 改变尺寸后，哪些比例或等式仍成立？ |
| 物理 | [单摆](http://127.0.0.1:5666/#pendulum)设摆长、质量和初角，拖摆球松手计时 | 比较摆长 0.25 m 和 1 m 各完成五次全振动的时间。讲台按小角度近似计算，初角 1° 至 10°，忽略空气阻力 |
| 化学 | [水分子](http://127.0.0.1:5666/#water)和[甲烷](http://127.0.0.1:5666/#methane)点击球位装配、转动和拆分 | 说明投影与空间构型的区别。拆分用于观察结构，不代表反应过程 |
| 生物 | [植物细胞](http://127.0.0.1:5666/#cell)点编号辨认结构。[DNA](http://127.0.0.1:5666/#dna)选横档补配碱基 | 比较位置和功能，归纳模型中的配对关系 |
| 语文 | [桃花源记](http://127.0.0.1:5666/#peach)、[赤壁赋](http://127.0.0.1:5666/#cliff)切换情境，为画面选配原句 | 引用原文，说明视角和情绪怎样变化 |
| 历史 | [赵州桥](http://127.0.0.1:5666/#bridge)拖水位线，对比两种桥肩。[活字](http://127.0.0.1:5666/#print)输入六个字，切到拣字后交换两个字模，排版、覆纸、揭纸 | 比较相同水位下的过水空间，或讨论字模为何用反字。水位、建筑与工序均为教学示意 |
| 政治 | [垃圾分类](http://127.0.0.1:5666/#green)点桶投放。[社区议事会](http://127.0.0.1:5666/#council)比较三种方案，录入各方案的举手票数 | 说明选择理由、记录不同意见，分类以当地要求为准 |

### 离线使用

在已安装依赖的开发电脑上运行 `node scripts/export-classroom.mjs`。将生成的 `课件/七科互动课堂.html` 复制到教室电脑，用新版 Chrome 或 Edge 双击打开。可按学科筛选课例、切换 3D 观察、做自测、记录和导出，均无需联网。也保留 `课件/数学与物理互动课堂.html`，默认进入杠杆课，点「实验大厅」切到正方体截面。两个文件相互独立，使用项目内置的初始教材条目和插图。管理后台的修改需要联网打开本机实验大厅查看，离线课件不包含后台或学生个人账号。

版本参考[南昌市教学用书选用通知](https://www.nc.gov.cn/ncszf/jyxxa/202411/b69be7b1c1f64c99a9dde965ccecea17.shtml)、[南昌市西湖区公布的教材信息](https://xhq.nc.gov.cn/xhqrmzf/gggs/202407/87b9926c09b14c919bc51b61cb31a203.shtml)与[南昌市公开课例中的教材版本](https://edu.nc.gov.cn/ncjyj/xjzx/202512/dc946778706b4f37a007817b286bf160/files/附件2%20：2025年南昌市AI赋能教育应用成果展示活动（复习作业）获奖名单.pdf)。不同学校、年级和学年可能使用不同版本，需依据实际课本复核。水分子键角等知识为拓展观察内容。

- `pnpm exec vitest run --dom src/lab` 检查模型、截面裁剪与面积、杠杆平衡、单摆公式和水分子键角。
- `node scripts/check-lab.mjs` 使用 Chrome 检查运行中的本地课堂，按初始目录覆盖七科两个学段。
- 导出离线课件后，`node scripts/check-discussion.mjs` 检查同屏问答、板书、装杆调平、拖动与松手、分组对照、导出及断网切换课例。
- `node scripts/check-rounds.mjs` 检查在线和断网轮答、原题回看、换组、双组对照、板书、3D 记录和报告打印。
- `node scripts/check-subjects.mjs` 在导出七科课件后检查其余 13 课的在线与断网操作、3D 切换、关闭 WebGL 后的操作图、记录与复现。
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
