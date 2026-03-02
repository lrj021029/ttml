# ✨ 歌词转 TTML 转换器

一个现代化的 React + Vite 网页应用，用于将 LRC/ESLRC 歌词转换为 Apple TTML 格式。

## 🌟 功能特性

- 📝 **实时转换** - 输入 LRC/ESLRC，实时显示 TTML 输出
- 🎨 **美观界面** - 流体渐变背景，玻璃态卡片设计
- ✨ **粒子效果** - 跟随鼠标的粒子拖尾动画
- 🎵 **代码高亮** - TTML 输出带 XML 语法高亮
- 📋 **快速复制** - 一键粘贴输入，一键复制输出
- 📱 **响应式设计** - 支持各种屏幕尺寸

## 🚀 快速开始

### 本地开发

```bash
# 安装依赖
npm install

# 启动开发服务器
npm run dev
```

访问 http://localhost:5173 查看应用

### 部署到 GitHub Pages

详见 [DEPLOY.md](./DEPLOY.md) 文件获取完整部署指南。

简要步骤：
```bash
# 1. 修改 package.json 中的 homepage
# 2. 安装部署工具
npm install --save-dev gh-pages

# 3. 部署
npm run deploy
```

## 📦 项目结构

```
ttml/
├── src/
│   ├── App.jsx           # 主应用组件
│   ├── index.css         # 全局样式
│   └── main.jsx          # 入口文件
├── dist/                 # 生产构建输出
├── package.json
├── vite.config.js
└── README.md
```

## 🛠️ 技术栈

- **React 18** - UI 框架
- **Vite 5** - 构建工具
- **Highlight.js** - 代码高亮
- **CSS3** - 流体渐变、玻璃态、动画

## 🎯 支持的格式

### LRC 格式
```
[ti:歌曲名]
[ar:艺术家]
[00:00.00]第一句歌词
[00:04.00]第二句歌词
```

### ESLRC 格式（逐字时间戳）
```
[00:45.858]迷[00:46.110]迷[00:46.382]蒙[00:46.561]蒙
```

## 📄 许可证

MIT

## 👨‍💻 作者

Created with ❤️
