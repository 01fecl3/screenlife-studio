# Screenlife Studio

[简体中文](README.md) · English · [日本語](README.ja.md)

Make desktop films on your Mac by arranging windows, messages and cursor actions on a timeline. Projects include their media. The release bundles the runtime and encoder for offline editing and export.

**[Download for Apple Silicon](https://github.com/01fecl3/screenlife-studio/releases/latest)** · [Report an issue](https://github.com/01fecl3/screenlife-studio/issues)

![Frames from the application tour](docs/applications.jpg)

## Try a shot

Unzip the release asset ending in `mac-arm64.zip` and open ScreenlifeStudio.app. In the left sidebar, choose **应用与窗口 → 演示工程** (Applications → Demo project), then **播放** (Play). Around ten seconds in, the YouTube window opens a local video. Move its pause event along the timeline to change where both the picture and sound stop.

## Applications and actions

| Surface | Actions you can stage |
|---|---|
| WeChat | Switch conversations, edit a draft, send or receive a message, receive and enlarge a picture, close the preview |
| Google Chrome | Set an address, navigate local pages, go back or forward, create, select or close a tab, move through page sections |
| X | Publish a post, search or clear the query, scroll the feed, like or bookmark the current post |
| YouTube | Stage a search with one local video result, open, play, pause and resume it, subscribe, like and comment |
| Custom application | Import screenshots, switch between screens, zoom, scroll and position cursor clicks |

These are offline film sets. Messages, posts and navigation affect only the project. To reproduce a specific version of an application, use your own screenshots in a custom window.

## Editing and sharing

1. Import local media with **导入** (Import), add an application in the left sidebar and set the author, contact, title, text or media in the inspector. Double-click supported controls in the preview to insert actions, or use the full list in the inspector.
2. Add an action at the playhead. Select its timeline event to change its value or start time. Drag an event to move it; drag the right edge of a timed event to change its duration.
3. Drag a window at zero seconds to set its initial layout. Drag it later to add a movement. Choose a partner window to stage a cover-and-reveal, side-by-side comparison or a stack of copies.
4. Choose **保存** (Save) to write a portable `.screenlife` file with embedded media. **导出 MP4** (Export) writes 1280×720 H.264 at 30 fps, with AAC audio when the project has audible video. Editable projects are in [examples](examples).

## Compatibility and building

The release targets Apple Silicon Macs. The editor UI is in Chinese. The Mac bundle is ad-hoc signed and has not been notarized by Apple. Version 0.3 opens older projects. Projects using application templates require 0.3 or later. Limits per project are 120 seconds, 32 assets, 32 windows, 1,200 events and 120 MB. Use PNG, JPEG or H.264/AAC MP4 where possible. MOV and WebM support depends on their codecs. Each video asset can be bound to one playback window.

Install Node.js 22.12 or later and Xcode Command Line Tools on an Apple Silicon Mac. The initial dependency and FFmpeg source downloads require internet access.

~~~sh
npm ci
npm test
npm run build:encoder
npm start
npm run package:mac
~~~

The ZIP is written to `dist/`. GitHub Actions checks the timeline and JavaScript syntax and provides a manual Mac build. The original code and sample artwork use the [MIT license](LICENSE). See [third-party notices](THIRD_PARTY.md) for the runtime and encoder.
