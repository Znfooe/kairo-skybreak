# ASTRA · 星轨档案

单页互动短篇。4 章、28 个镜头和 3 条分支共用同一条连续时间轴，无后端、账号、API 密钥或运行时 CDN。插画和飞舰使用三份本地 WebP 纹理；标题、光谱扫描、运镜、行星表面和机械拆解都在浏览器里绘制。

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

- 滚轮、纵向轻扫、拖动背景或底部时间轨可往返，允许停在两镜之间。方向键左右、底部箭头按镜头移动。MENU 可展开 28 镜头目录。按 Esc 关闭弹层。地址参数 `?shot=6` 可直接进入试飞。
- 左上「航线」打开三张分支画面。第 06 镜向右移动鼠标或用手指横滑，从蓝图到金属装甲再到实机，满推力后点击「突破音障」。第 12 镜点亮三盏引航灯，第 25 镜按序连星。每条分支影响本次访问的结局；三条全通时解锁最终通信。不要求通关即可从头滚动到结尾。
- G 开关涂鸦层，支持三种颜色、触笔压力、撤销和清空。
- 第一幕点击小行星可直接前往 ORBIT。移动指针改变景深与色散，停下后色散消退。
- 点击「自动巡航」观看约 93 秒的实时演出。滚轮、触屏滑动或「退出巡航」接管镜头。
- 右上角扫描框或 S 键切换光谱视图。SOUND 默认关闭，点击后才播放本地原创配乐。
- 第三幕「拆解核心」可切换外甲、转环、内核特写。触摸或鼠标拖动核心后松手惯性继续；聚焦后也支持方向键、Enter 和空格。
- 第四幕的行星云带、光环、背光和卫星由着色器实时生成。点击各幕档案可阅读完整故事。

## 模块与设计

- `src/motion.ts`：三维透视投影、镜头位置、角速度阻尼、指针能量。进度 0–27 可正反向求值。
- `src/main.ts`、`src/director.ts`：预载、ScrollTrigger 单次 pin、导航、巡航、拆解状态。长镜头时长对应叙事；常规按压、遮罩、悬停保持短反馈。
- `src/stage.ts`、`src/flight.glsl`、`src/planet.glsl`：WebGL2、虹膜匹配、倾转、引力环、光谱扫描、程序化深空。丢失上下文时回落到 CSS 和插画；能恢复时重建 GPU 资源。
- `src/core.ts`、`src/foundry.ts`、`src/alloy.vert`、`src/alloy.frag`：Three.js 生成曲面网格，WebGL2 计算圆角高光、分层金属反射、等离子体和惯性姿态，Canvas 2D 投影作降级。
- `src/reel.ts`、`src/chronicle.ts`、`src/scrub.ts`：根据浮点进度裁切渲染，完全遮挡的上一镜停绘。大跨度目录导航由跃迁遮罩衔接，不影响手动滚动。
- `src/kestrel.ts` 使用缓存的线稿与装甲图层和实机透明纹理；试飞和编队均不加载云层贴图。城市通过 `metropolis.ts` 和 `flyby.ts` 生成。晶体、金币、水波与行星网络通过 `reactor.glsl` 生成。独立的航线状态由 `routes.ts` 管理。
- `src/pages.ts`、`src/controls.ts`：档案、章节、焦点、光标、拖动和音乐。减少动态模式停用自动视差、惯性和滚动推镜，以渐显衔接。
- `src/style.css`：Asymmetric / Micro-interaction / Immersive。以冰蓝、朱橙、墨黑形成对比，Saira 搭配系统中日文字体，标题及控制图标为项目内原生 SVG。竖屏将主视觉放在标题上方。

## 验证与回滚

`npm run lint`、`npm run check`、`npm audit`、`npm test`、`npm run build`。测试报告包含全部 src TypeScript 模块；GLSL 由实际 WebGL 环境单独验证，不计入 V8 覆盖率。静态文件不写服务端数据，可直接切回上个已验证的构建。首次交付之前为本地空树基线。

Saira 字体与 Three.js 的许可文本位于 public。两幅场景纹理、飞舰素材及配乐为本项目制作，音频仅在用户操作后加载。
