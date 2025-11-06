// 简单的静态文件服务器
const express = require('express');
const path = require('path');

const app = express();
const PORT = 3000;

// 静态文件服务
app.use(express.static(path.join(__dirname, 'public')));

// 主页重定向
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// 启动服务器
app.listen(PORT, () => {
    console.log(`🎮 简单服务器启动成功！`);
    console.log(`📡 访问地址: http://localhost:${PORT}`);
    console.log(`📱 主游戏: http://localhost:${PORT}/`);
    console.log(`🧪 测试页面: http://localhost:${PORT}/test-mobile.html`);
});