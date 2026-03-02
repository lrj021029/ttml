# 部署到 GitHub Pages 完整指南

## 步骤 1：创建 GitHub 仓库

1. 访问 https://github.com/new
2. 填入仓库名：`ttml`
3. 选择 "Public"（公开）
4. 点击 "Create repository"

## 步骤 2：更新 package.json

已为你配置好，只需将以下部分中的 `YOUR_USERNAME` 替换为你的 GitHub 用户名：

```json
"homepage": "https://YOUR_USERNAME.github.io/ttml"
```

例如，如果你的用户名是 `firefly`，则应为：
```json
"homepage": "https://firefly.github.io/ttml"
```

## 步骤 3：安装部署工具

```bash
npm install --save-dev gh-pages
```

## 步骤 4：配置本地 Git

使用你的 GitHub 用户名和邮箱：

```bash
git config --global user.name "你的 GitHub 用户名"
git config --global user.email "你的 GitHub 邮箱"
```

## 步骤 5：添加远程仓库

```bash
git remote add origin https://github.com/YOUR_USERNAME/ttml.git
git branch -M main
git push -u origin main
```

## 步骤 6：部署应用

```bash
npm run deploy
```

这个命令会：
1. 构建生产版本 (`npm run build`)
2. 使用 `gh-pages` 将 `dist` 文件夹推送到 GitHub 的 `gh-pages` 分支

## 步骤 7：启用 GitHub Pages

1. 进入仓库设置：https://github.com/YOUR_USERNAME/ttml/settings
2. 找到 "Pages" 部分
3. 在 "Build and deployment" 中，选择：
   - Source: "Deploy from a branch"
   - Branch: "gh-pages" 和 "/ (root)"
4. 点击 Save

## 步骤 8：访问你的应用

你的应用将部署在：
```
https://YOUR_USERNAME.github.io/ttml/
```

## 后续更新

每次修改代码后，使用以下命令更新：

```bash
git add .
git commit -m "你的提交信息"
git push
npm run deploy
```

## 常见问题

**Q: 为什么我的应用加载不了？**
A: 确保 `package.json` 的 `homepage` 值正确，且与仓库名称一致。

**Q: 可以自定义域名吗？**
A: 可以！在 GitHub Pages 设置中添加自定义域名即可。

**Q: 部署失败了怎么办？**
A: 运行以下命令查看错误：
```bash
npm run deploy -- --verbose
```
