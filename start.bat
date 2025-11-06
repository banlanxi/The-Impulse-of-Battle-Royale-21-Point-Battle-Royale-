@echo off
echo ========================================
echo 大逃杀21点游戏 - 启动脚本
echo ========================================

echo.
echo 正在检查Node.js是否安装...
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [错误] Node.js未安装，请先安装Node.js
    echo 下载地址: https://nodejs.org/
    pause
    exit /b 1
)

echo [✓] Node.js已安装

echo.
echo 正在检查npm依赖包...
if not exist node_modules (
    echo [信息] 正在安装依赖包...
    npm install
    if %errorlevel% neq 0 (
        echo [错误] 依赖包安装失败
        pause
        exit /b 1
    )
    echo [✓] 依赖包安装完成
) else (
    echo [✓] 依赖包已存在
)

echo.
echo 正在检查数据库连接...
echo [提示] 请确保MySQL服务正在运行，并且已创建数据库
echo 数据库名称: battle_royale_blackjack
echo 用户名: root
echo 密码: root
echo.
echo 如果还没有创建数据库，请执行以下步骤：
echo 1. 打开MySQL命令行: mysql -u root -p
echo 2. 创建数据库: CREATE DATABASE battle_royale_blackjack;
echo 3. 导入表结构: mysql -u root -p battle_royale_blackjack < database/setup.sql
echo.

echo 准备启动游戏服务器...
echo 服务器将在 http://localhost:3000 启动
echo 按 Ctrl+C 停止服务器
echo ========================================
echo.

npm start

pause