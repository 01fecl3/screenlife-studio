# Screenlife Studio · 桌面影像工作台

用可编辑的窗口和时间线制作桌面短片。把照片压在聊天窗口上方、让被遮住的视频继续发声，或把文字逐字删掉，都可以在播放头所在的位置直接编排。

**[下载 Apple 芯片 Mac 版](https://github.com/01fecl3/screenlife-studio/releases/latest)** · [反馈问题](https://github.com/01fecl3/screenlife-studio/issues)

![工作台实机画面](docs/workbench.png)

## 第一次使用

1. 在 Releases 的 Assets 中下载名称以 `mac-arm64.zip` 结尾的安装包，解压并打开 ScreenlifeStudio.app。程序自带运行环境和编码器，编辑、保存与导出均可离线完成。当前 Mac 包使用临时签名，尚未经过 Apple 公证，系统可能提示无法验证开发者。
2. 播放随应用打开的 12 秒示例。把播放头拖到约第 2 秒，观察聊天窗口如何移动到照片前方，再把时间线上的移动事件往后拖，比较显露时机。
3. 选择「导入」添加本地图片或视频，点击素材名称创建窗口。在第 0 秒拖动或调整大小会修改初始构图，在其他时刻拖动会生成移动事件。在属性面板中可替换窗口的素材。
4. 选择前景窗口和「配对窗口」，应用「遮挡后显露」或「并列对照」。也可以添加「光标点击」，用横向、纵向百分比指定落点。窗口移动或缩放时，落点随窗口变化。拖动时间线上的事件或其右缘可以调整开始时间或时长。
5. 保存为 `.screenlife`，素材和时间线会一起存入文件，可发给安装同版本工作台的人。导出为 1280×720、30 fps 的 H.264 MP4，有声视频的声音按窗口音量混入成片。

## 支持范围

本次发行面向 Apple 芯片 Mac，已在 M4 上测试。工程上限为 120 秒、32 个素材、32 个窗口、120 MB。建议使用 PNG、JPEG 或 H.264/AAC MP4。MOV 和 WebM 的可用性取决于内含编解码器。视频被遮挡或窗口关闭后，原声继续播放。工作台可读取 0.1 版工程。包含「光标点击」的新工程应使用 0.2 或更高版本打开。

## 从源码运行和构建

Apple 芯片 Mac 上需安装 Node.js 22.12 或更高版本及 Xcode Command Line Tools。首次获取依赖和 FFmpeg 源码时需要联网。

~~~sh
npm ci
npm test
npm run build:encoder
npm start
~~~

运行 `npm run package:mac` 将在 `dist/` 生成可分发的 ZIP。GitHub Actions 在推送和拉取请求时检查时间线与脚本语法，也可在 Actions 页面手动运行 Check editor 来构建 Mac 包。

`engine.js` 计算窗口在任意时刻的状态，`studio.js` 将该状态用于编辑、预览和逐帧导出，`main.cjs` 负责本地文件和编码。应用代码与示例插画采用 [MIT 许可证](LICENSE)。运行时和编码器各自的许可证、源码与构建方式见 [第三方组件说明](THIRD_PARTY.md)。
