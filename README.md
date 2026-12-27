# ASTRA · 星轨档案

单页互动短篇。四个章节由同一个连续的相机时间轴连接，无后端、账号、API 密钥或运行时 CDN。插画是两个 WebP 纹理；标题、光谱扫描、运镜、行星表面和机械拆解都在浏览器里绘制。

## 运行与构建

使用 Node.js 24 和 npm，在项目目录执行：

```powershell
$env:npm_config_cache = 'E:\Vibe\npm-cache'
$env:TEMP = $env:TMP = 'E:\Vibe\Temp'
npm ci
npm run dev
```

本地静态预览：先 `npm run build`，再 `npm run preview`。准备上线时，在 Vercel 导入项目根目录，使用 Vite、构建命令 `npm run build`、输出目录 `dist`。无需设置环境变量或函数。本项目没有执行发布操作。实际托管费用取决于所选计划和流量。

## 怎么玩

- 滚轮或纵向轻扫切换章节，方向键左右、底部箭头或 MENU 可跳转。按 Esc 返回。
- 第一幕点击小行星可直接前往 ORBIT。移动指针改变景深与色散，停下后色散消退。
- 点击「自动巡航」观看约 27 秒的实时演出。滚轮、触屏滑动或「退出巡航」接管镜头。
- 右上角扫描框或 S 键切换光谱视图。SOUND 默认关闭，点击后才播放本地原创配乐。
- 第三幕「拆解核心」可切换外甲、转环、内核特写。触摸或鼠标拖动核心后松手惯性继续；聚焦后也支持方向键、Enter 和空格。
- 第四幕的行星云带、光环、背光和卫星由着色器实时生成。点击各幕档案可阅读完整故事。

## 模块与设计

- `src/motion.ts`：三维透视投影、镜头位置、角速度阻尼、指针能量。进度 0–3 可正反向求值。
- `src/main.ts`、`src/director.ts`：预载、ScrollTrigger 单次 pin、导航、巡航、拆解状态。长镜头时长对应叙事；常规按压、遮罩、悬停保持短反馈。
- `src/stage.ts`、`src/flight.glsl`、`src/planet.glsl`：WebGL2、虹膜匹配、倾转、引力环、光谱扫描、程序化深空。丢失上下文时回落到 CSS 和插画；能恢复时重建 GPU 资源。
- `src/core.ts`：Three.js 透视矩阵投影三轴几何并由 Canvas 2D 绘出墨线、装甲和晶核。无需模型文件。
- `src/pages.ts`、`src/controls.ts`：档案、章节、焦点、光标、拖动和音乐。减少动态模式停用自动视差、惯性和滚动推镜，以渐显衔接。
- `src/style.css`：Asymmetric / Micro-interaction / Immersive。以冰蓝、朱橙、墨黑形成对比，Saira 搭配系统中日文字体，标题及控制图标为项目内原生 SVG。竖屏将主视觉放在标题上方。

## 验证与回滚

`npm run lint`、`npm run check`、`npm audit`、`npm test`、`npm run build`。测试报告包含全部 src TypeScript 模块；GLSL 由实际 WebGL 环境单独验证，不计入 V8 覆盖率。静态文件不写服务端数据，可直接切回上个已验证的构建。首次交付之前为本地空树基线。

Saira 字体与 Three.js 的许可文本位于 public。两幅场景纹理及配乐为本项目制作，音频仅在用户操作后加载。
