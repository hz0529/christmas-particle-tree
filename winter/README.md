# 雪夜圣诞礼物

在线地址：<https://hz0529.github.io/christmas-particle-tree/winter/?name=zhangsan>

## 姓名参数

- `?name=zhangsan`：开场显示 `For zhangsan`，结尾显示 `To My Dear zhangsan`。
- `?name=张三`：支持中文姓名；分享时浏览器会自动进行 URL 编码。
- 未填写或留空：默认 `Yuki`。
- 姓名最多保留 32 个 Unicode 字符，用 `textContent` 显示，不能注入 HTML。

## 播放

点击“拆开礼物”后，动画和背景音乐开始。包含光束聚树、镜头拉近、圣诞球近景、极光、烟花、定制祝福，以及声音开关和重播。

网页自适应桌面、平板和手机，不依赖外部 JavaScript 库。背景音乐复用上一级 `bgm.mp3`。要离线运行，应保留 `site` 目录结构，并用本地静态服务器打开。

## 素材

- 雪山湖景和圣诞球近景：从用户提供的视频截取并处理。
- 银白粒子树、雪花、星尘、烟花、极光：Canvas 代码绘制。
- Great Vibes 字体：Google Fonts 开源字体，SIL Open Font License，许可证位于 `assets/FONT-LICENSE.txt`。

## 目录

`index.html` 页面结构，`styles.css` 自适应布局，`scene.js` 动画和姓名参数处理，`assets/` 静态素材。
