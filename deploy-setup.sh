#!/bin/bash

# 颜色定义
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${YELLOW}🚀 LRC to TTML 转换器 - GitHub Pages 部署向导${NC}\n"

# 检查必要的工具
echo -e "${YELLOW}检查环境...${NC}"
if ! command -v git &> /dev/null; then
    echo -e "${RED}❌ 未找到 git，请先安装 git${NC}"
    exit 1
fi
echo -e "${GREEN}✓ git 已安装${NC}"

if ! command -v npm &> /dev/null; then
    echo -e "${RED}❌ 未找到 npm，请先安装 Node.js${NC}"
    exit 1
fi
echo -e "${GREEN}✓ npm 已安装${NC}\n"

# 获取用户信息
echo -e "${YELLOW}请输入你的信息：${NC}"
read -p "GitHub 用户名: " USERNAME
read -p "GitHub 邮箱: " EMAIL

if [ -z "$USERNAME" ] || [ -z "$EMAIL" ]; then
    echo -e "${RED}❌ 用户名或邮箱不能为空${NC}"
    exit 1
fi

# 配置 git
echo -e "\n${YELLOW}配置 git...${NC}"
git config --global user.name "$USERNAME"
git config --global user.email "$EMAIL"
echo -e "${GREEN}✓ git 已配置${NC}\n"

# 更新 homepage
echo -e "${YELLOW}更新 package.json...${NC}"
sed -i '' "s|YOUR_USERNAME|$USERNAME|g" package.json
echo -e "${GREEN}✓ homepage 已更新为: https://$USERNAME.github.io/ttml${NC}\n"

# 安装依赖
echo -e "${YELLOW}安装依赖...${NC}"
npm install --save-dev gh-pages
echo -e "${GREEN}✓ 依赖已安装${NC}\n"

# 生成提交信息
echo -e "${YELLOW}准备提交...${NC}"
git add package.json
git commit -m "更新部署配置"
echo -e "${GREEN}✓ 已提交${NC}\n"

# 提示后续步骤
echo -e "${GREEN}========================================${NC}"
echo -e "${GREEN}✨ 设置完成！${NC}"
echo -e "${GREEN}========================================${NC}\n"

echo -e "${YELLOW}后续步骤：${NC}"
echo "1. 访问 https://github.com/new 创建新仓库 'ttml'"
echo ""
echo "2. 添加远程仓库："
echo -e "${YELLOW}   git remote add origin https://github.com/$USERNAME/ttml.git${NC}"
echo -e "${YELLOW}   git branch -M main${NC}"
echo -e "${YELLOW}   git push -u origin main${NC}"
echo ""
echo "3. 部署到 GitHub Pages："
echo -e "${YELLOW}   npm run deploy${NC}"
echo ""
echo "4. 在 GitHub 仓库设置中启用 Pages（分支：gh-pages）"
echo ""
echo "5. 访问 https://$USERNAME.github.io/ttml 查看你的应用！"
echo ""
echo -e "${GREEN}更多信息请查看 DEPLOY.md 文件${NC}\n"
