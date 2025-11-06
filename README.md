# 大逃杀21点 - Battle Royale Blackjack

一个基于HTML5的实时多人在线对战游戏，支持打包为iOS应用。

## 游戏特色

- **多人实时对战**: 支持10名玩家同场竞技（可扩展到50人）
- **大逃杀玩法**: 存活获得积分，被击败会损失积分
- **21点对决**: 遇到其他玩家时进行21点扑克对决
- **移动端支持**: 响应式设计，支持触屏操作
- **iOS打包**: 支持Cordova打包为iOS应用

## 技术栈

### 前端
- HTML5 + CSS3 + JavaScript (ES6+)
- Socket.IO (实时通信)
- 响应式设计 (移动端适配)

### 后端
- Node.js + Express
- Socket.IO (WebSocket服务)
- MySQL (数据存储)

### 移动端
- Cordova/PhoneGap (混合应用)
- iOS支持

## 快速开始

### 1. 环境要求

- Node.js 14+
- MySQL 5.7+
- npm 6+

### 2. 安装依赖

```bash
# 克隆项目
git clone <repository-url>
cd battle-royale-blackjack

# 安装后端依赖
npm install
```

### 3. 数据库设置

```bash
# 创建数据库
mysql -u root -p
CREATE DATABASE battle_royale_blackjack;

# 导入表结构
mysql -u root -p battle_royale_blackjack < database/setup.sql
```

### 4. 配置数据库连接

编辑 `database/connection.js` 文件，修改数据库配置：

```javascript
const dbConfig = {
    host: 'localhost',
    user: 'root',
    password: 'your_password',
    database: 'battle_royale_blackjack'
};
```

### 5. 启动服务器

```bash
# 开发模式（自动重启）
npm run dev

# 生产模式
npm start
```

服务器将在 `http://localhost:3000` 启动。

## 游戏玩法

### 基本规则
1. 每位玩家初始200积分
2. 在地图上移动寻找其他玩家
3. 相遇时进行21点对决，赢家获得输家25%的积分
4. 失败3次即被淘汰
5. 最后存活的玩家获胜

### 操作说明
- **PC端**: 使用WASD或方向键移动
- **移动端**: 使用屏幕虚拟按键移动
- **搜索玩家**: 点击搜索按钮寻找附近玩家
- **21点对决**: 遇到玩家时自动弹出对决界面

### 21点规则
- 目标是让手牌点数接近21点但不能超过
- A可以算作1点或11点
- J、Q、K算作10点
- 超过21点即为爆牌，直接输掉对决

## 项目结构

```
battle-royale-blackjack/
├── public/                 # 前端文件
│   ├── index.html         # 主页面
│   ├── style.css          # 样式文件
│   └── game.js            # 游戏逻辑
├── database/              # 数据库相关
│   ├── connection.js      # 数据库连接
│   └── setup.sql          # 数据库结构
├── game/                  # 游戏核心逻辑
│   ├── Player.js          # 玩家类
│   ├── Blackjack.js       # 21点游戏类
│   └── GameRoom.js        # 游戏房间类
├── server.js              # 服务器主文件
├── package.json           # 项目配置
├── config.xml            # Cordova配置
└── README.md             # 说明文档
```

## iOS打包

### 1. 安装Cordova

```bash
npm install -g cordova
```

### 2. 添加iOS平台

```bash
cordova platform add ios
```

### 3. 构建应用

```bash
cordova build ios
```

### 4. 在Xcode中打开

```bash
# 使用Xcode打开项目进行进一步配置和打包
open platforms/ios/BattleRoyaleBlackjack.xcworkspace
```

### 5. 证书和签名

在Xcode中配置开发者证书和应用签名，然后可以打包为IPA文件。

## 开发说明

### API接口

- `GET /api/rooms` - 获取房间列表
- `POST /api/rooms` - 创建新房间

### Socket事件

客户端事件：
- `joinRoom` - 加入房间
- `move` - 移动玩家
- `challenge` - 发起挑战
- `blackjackHit` - 21点要牌
- `blackjackStand` - 21点停牌

服务器事件：
- `joinedRoom` - 成功加入房间
- `gameStarted` - 游戏开始
- `playerMoved` - 玩家移动
- `battleStarted` - 对战开始
- `battleEnded` - 对战结束
- `gameOver` - 游戏结束

### 扩展功能

项目已预留扩展接口，可以轻松添加：
- 玩家统计和排行榜
- 更多游戏模式
- 道具系统
- 语音聊天
- 社交功能

## 部署建议

### 生产环境部署
1. 使用PM2进程管理器
2. 配置Nginx反向代理
3. 启用HTTPS
4. 数据库优化和备份
5. 服务器监控

### 扩展服务器配置
```javascript
// 使用PM2启动
pm2 start server.js --name "battle-royale-blackjack"

// 开机自启
pm2 startup
pm2 save
```

## 贡献指南

1. Fork项目
2. 创建功能分支
3. 提交更改
4. 发起Pull Request

## 许可证

MIT License

## 联系方式

如有问题或建议，请提交Issue或联系开发团队。

---

**注意**: 这是一个演示项目，用于教学和学习目的。在生产环境中使用前请进行充分的安全测试和性能优化。