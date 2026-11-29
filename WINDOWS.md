# K-Overlay-Studio Windows 快速开始

适用于 v0.2.0-preview.1 的 Windows x64 ZIP。

## 解压并安装依赖

完整解压到有写权限的英文路径，例如 `D:\KOverlayDemo`。保留目录结构。环境需要 64 位 Windows、.NET Framework 4.6.2 或更新版本、WebView2 Evergreen Runtime、Node.js 22.12 或更新版本，以及 PATH 中可用的 FFmpeg 和 ffprobe。

在解压后的项目根目录打开 PowerShell，执行以下命令。首次安装需要联网。Chrome 由 Puppeteer 选择适配版本。

```powershell
node --version
ffmpeg -version
ffprobe -version
cd motion-playground
$env:PUPPETEER_SKIP_DOWNLOAD = 'true'
npm.cmd ci
Remove-Item Env:PUPPETEER_SKIP_DOWNLOAD
npx.cmd puppeteer browsers install chrome
```

双击 `motion-playground\desktop\bin\K-Overlay-Studio.exe`。启动器未做代码签名。中文字体由本机提供，可选用思源黑体。导出需要可写目录和充足的磁盘空间。

## 用示例做一次透明导出

1. 在准备页选择 `release-demo/demo.srt`，保留 9:16，然后导入同目录的 `demo-candidate.json` 并应用到时间轴。
2. 选中章节条，在参数面板修改章节表，然后点「导出编排 JSON」。从准备页的「恢复上次草稿」可以取回本机草稿。
3. 点「导出透明 MOV」，选 720p、24 fps，开始导出。成品包含透明 MOV 和 WebM。
4. 在剪辑软件新建 9:16 项目，把 `release-demo/voice-demo.mp4` 放在主轨，把导出的透明 MOV 放在上方，两条素材的开始对齐。应能透过动效层看到原片。

示例使用本项目制作的示意画面和合成旁白。

### Chrome 下载失败时

本机已安装 Edge 时，可以从项目根目录在同一个 PowerShell 窗口运行以下命令。请按本机安装位置修改路径。之后通过这组命令启动，编辑台会用 Edge 渲染导出。

```powershell
$env:PUPPETEER_EXECUTABLE_PATH = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
Start-Process .\motion-playground\desktop\bin\K-Overlay-Studio.exe
```
