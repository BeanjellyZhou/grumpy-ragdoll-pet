# 暴躁布偶 · 桌面宠物 (Grumpy Ragdoll Desktop Pet)

基于 **Tauri v2 + Vue 3 + TypeScript + Rust** 开发的轻量化桌面互动宠物，完整内置 9 大定稿透明立绘形态、全局键盘打字联动、系统托盘与物理微动效。

## 功能一览

- **9 大定稿形态全互动**：核心形态、待机、被拎起、陪你打字、摸头顺毛、暴躁抓狂、讨小鱼干、露肚皮撒娇、呼噜打瞌睡
- **全局陪你打字**：在电脑上任何软件（微信、Word、IDE、浏览器）里敲键盘，暴躁布偶都会同步弹出马卡龙键盘狂敲
- **好感度机制**：轻点猫头顺毛涨好感；2 秒内连续狂点触发暴躁抓狂；好感度 ≥ 60% 点击肚皮解锁「露肚皮撒娇」；右键随时喂小鱼干
- **系统托盘常驻**：左键托盘图标快速显隐宠物，右键支持喂小鱼干、哄睡、开启「鼠标穿透（防误触）」和退出

## 快速启动

### 1. 环境准备
确保本机已安装：
- [Node.js](https://nodejs.org/) (推荐 v20+)
- [Rust](https://www.rust-lang.org/tools/install) (rustup)

### 2. 安装依赖并运行
在项目根目录打开终端，依次执行：

```bash
npm install
npm run tauri dev
```

首次编译 Rust 依赖需要 1~3 分钟，编译完成后暴躁布偶就会出现在你的桌面上！

### 3. 打包对外分发安装包

```bash
npm run tauri build
```

打包产物位于 `src-tauri/target/release/bundle/`（Windows 生成 `.exe` / `.msi`，macOS 生成 `.dmg`）。

> **macOS 提示**：
> 1. 首次使用全局打字联动时，请在「系统设置 → 隐私与安全性 → 辅助功能 / 输入监控」中勾选本应用（开发期勾选终端或 VS Code）。
> 2. 如需生成 `.icns` 图标，可执行 `npx tauri icon src-tauri/icons/icon.png`。
