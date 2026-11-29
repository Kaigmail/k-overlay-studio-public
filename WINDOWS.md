# K-Overlay-Studio Windows 快速开始

把 Windows x64 ZIP 完整解压到有写权限的英文路径。需要 64 位 Windows、.NET Framework 4.6.2 或更新版本、WebView2 Evergreen Runtime、Node.js 22.12 或更新版本，以及 PATH 中的 FFmpeg 和 ffprobe。

从解压后的项目根目录打开 PowerShell，执行以下命令。首次安装需要联网。

```powershell
cd motion-playground
$env:PUPPETEER_SKIP_DOWNLOAD = 'true'
npm.cmd ci
Remove-Item Env:PUPPETEER_SKIP_DOWNLOAD
npx.cmd puppeteer browsers install chrome
```

双击 `motion-playground\desktop\bin\K-Overlay-Studio.exe`。启动器未做代码签名。

如果 Chrome 下载失败，可以从项目根目录指定本机已安装的 Edge。按本机位置调整路径。

```powershell
$env:PUPPETEER_EXECUTABLE_PATH = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
Start-Process .\motion-playground\desktop\bin\K-Overlay-Studio.exe
```

在准备页选取 [示例字幕](release-demo/demo.srt)，保持 9:16，再导入 [示例编排](release-demo/demo-candidate.json) 并应用到时间轴。编辑章节条后，选择 720p、24 fps，导出透明 MOV 和 WebM。剪辑时将透明文件放在自己的底片上方。
