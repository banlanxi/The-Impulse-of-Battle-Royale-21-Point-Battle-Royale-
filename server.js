const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const path = require('path');
const { testConnection } = require('./database/connection');

// 游戏相关类
const GameRoom = require('./game/GameRoom');
const Player = require('./game/Player');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

// 中间件
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// 游戏房间管理
const gameRooms = new Map();
let roomIdCounter = 1;

// 测试数据库连接
testConnection();

// 基础路由
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// 获取房间列表
app.get('/api/rooms', (req, res) => {
    const rooms = Array.from(gameRooms.values()).map(room => room.getRoomStatus());
    res.json(rooms);
});

// 创建新房间
app.post('/api/rooms', (req, res) => {
    const { maxPlayers = 2 } = req.body;
    const roomId = `room_${roomIdCounter++}`;
    const room = new GameRoom(roomId, maxPlayers);
    gameRooms.set(roomId, room);

    res.json(room.getRoomStatus());
});

// Socket.IO 连接处理
io.on('connection', (socket) => {
    console.log(`玩家连接: ${socket.id}`);

    // 玩家加入游戏（智能匹配）
    socket.on('joinGame', async (data) => {
        const { username } = data;
        console.log(`${username} 申请加入游戏`);

        // 寻找可用的房间
        let availableRoom = null;
        let roomId = null;

        // 优先寻找等待中的房间
        for (const [id, room] of gameRooms.entries()) {
            if (room.status === 'waiting' && !room.isFull()) {
                availableRoom = room;
                roomId = id;
                break;
            }
        }

        // 如果没有可用房间，创建新房间
        if (!availableRoom) {
            roomId = `room_${roomIdCounter++}`;
            availableRoom = new GameRoom(roomId, 2);
            gameRooms.set(roomId, availableRoom);
            console.log(`创建新房间: ${roomId}`);
        }

        // 加入房间
        const player = availableRoom.addPlayer(socket.id, username, socket.id);
        if (!player) {
            socket.emit('error', { message: '加入房间失败' });
            return;
        }

        // 加入Socket.IO房间
        socket.join(roomId);
        socket.currentRoom = roomId;
        socket.username = username;

        // 通知玩家加入成功
        socket.emit('joinedRoom', {
            room: availableRoom.getRoomStatus(),
            player: player.getStatus()
        });

        // 通知房间内其他玩家
        socket.to(roomId).emit('playerJoined', {
            player: player.getStatus()
        });

        console.log(`${username} 成功加入房间 ${roomId}，当前玩家数: ${availableRoom.getPlayerCount()}`);

        // 如果房间玩家数达到2人，显示倒计时
        if (availableRoom.getPlayerCount() >= 2 && availableRoom.status === 'waiting') {
            io.to(roomId).emit('gameCountdown', { countdown: 5 });

            setTimeout(() => {
                if (availableRoom.status === 'waiting') {
                    startGame(roomId);
                }
            }, 5000);
        }
    });

    // 玩家指定房间加入
    socket.on('joinRoom', async (data) => {
        const { roomId, username } = data;
        const room = gameRooms.get(roomId);

        if (!room) {
            socket.emit('error', { message: '房间不存在' });
            return;
        }

        if (room.isFull()) {
            socket.emit('error', { message: '房间已满' });
            return;
        }

        // 将玩家加入房间
        const player = room.addPlayer(socket.id, username, socket.id);
        if (!player) {
            socket.emit('error', { message: '加入房间失败' });
            return;
        }

        // 加入Socket.IO房间
        socket.join(roomId);
        socket.currentRoom = roomId;

        // 通知玩家加入成功
        socket.emit('joinedRoom', {
            room: room.getRoomStatus(),
            player: player.getStatus()
        });

        // 通知房间内其他玩家
        socket.to(roomId).emit('playerJoined', {
            player: player.getStatus()
        });

        // 如果房间已满且游戏未开始，自动开始游戏
        if (room.isFull() && room.status === 'waiting') {
            setTimeout(() => {
                startGame(roomId);
            }, 3000);  // 3秒后开始游戏
        }
    });

    // 玩家移动
    socket.on('move', (data) => {
        const { x, y } = data;
        const roomId = socket.currentRoom;
        const room = gameRooms.get(roomId);

        if (!room) return;

        if (room.movePlayer(socket.id, x, y)) {
            const player = room.players.get(socket.id);

            // 检查是否遇到其他玩家
            const encounters = room.checkEncounters(socket.id);

            // 通知所有玩家位置更新
            io.to(roomId).emit('playerMoved', {
                playerId: socket.id,
                x: player.x,
                y: player.y,
                encounters: encounters.map(p => p.getStatus())
            });
        }
    });

    // 发起21点挑战
    socket.on('challenge', (data) => {
        const { targetPlayerId } = data;
        const roomId = socket.currentRoom;
        const room = gameRooms.get(roomId);

        if (!room) return;

        const battleResult = room.initiateBattle(socket.id, targetPlayerId);

        if (battleResult) {
            // 通知对战双方
            io.to(socket.id).emit('battleStarted', battleResult);
            io.to(targetPlayerId).emit('battleStarted', battleResult);

            // 通知其他玩家这两个玩家正在战斗
            socket.to(roomId).emit('playersInBattle', {
                player1Id: socket.id,
                player2Id: targetPlayerId
            });
        } else {
            socket.emit('error', { message: '无法发起挑战' });
        }
    });

    // 21点游戏 - 要牌
    socket.on('blackjackHit', () => {
        const roomId = socket.currentRoom;
        const room = gameRooms.get(roomId);

        if (!room) return;

        const result = room.playerHit(socket.id);

        if (!result) {
            return;
        }

        // 检查是否是战斗结束（result 包含 message 字段但没有 hand）
        if (result.message && !result.hand) {
            // 战斗结束
            io.to(roomId).emit('battleEnded', result);
        } else if (result.hand) {
            // 正常要牌或达到最大手牌数，更新手牌
            const player = room.players.get(socket.id);
            const opponentId = room.currentBattles.get(socket.id);

            // 通知玩家自己
            io.to(socket.id).emit('blackjackUpdate', result);
            
            // 通知对手
            if (opponentId) {
                io.to(opponentId).emit('opponentUpdate', {
                    handValue: player.handValue,
                    handCount: player.hand.length,
                    maxCards: result.maxCards || false
                });
            }
        }
    });

    // 21点游戏 - 停牌
    socket.on('blackjackStand', () => {
        const roomId = socket.currentRoom;
        const room = gameRooms.get(roomId);

        if (!room) return;

        const result = room.playerStand(socket.id);

        if (result === true) {
            // 玩家停牌，通知对手
            const player = room.players.get(socket.id);
            const opponentId = room.currentBattles.get(socket.id);

            if (opponentId) {
                io.to(opponentId).emit('opponentUpdate', {
                    handValue: player.handValue,
                    handCount: player.hand.length,
                    stood: true
                });
            }
        } else if (result && typeof result === 'object' && result.message) {
            // 对战结束，通知整个房间
            io.to(roomId).emit('battleEnded', result);
        }
    });

    // 断开连接处理
    socket.on('disconnect', () => {
        console.log(`玩家断开连接: ${socket.id}`);
        const roomId = socket.currentRoom;

        if (roomId && gameRooms.has(roomId)) {
            const room = gameRooms.get(roomId);
            room.removePlayer(socket.id);

            // 通知房间内其他玩家
            socket.to(roomId).emit('playerLeft', {
                playerId: socket.id
            });

            // 如果房间空了，删除房间
            if (room.getPlayerCount() === 0) {
                gameRooms.delete(roomId);
            }
        }
    });
});

// 开始游戏
function startGame(roomId) {
    const room = gameRooms.get(roomId);
    if (!room) return;

    console.log(`准备开始游戏 ${roomId}, 玩家数量: ${room.getPlayerCount()}`);

    if (room.startGame()) {
        console.log(`游戏 ${roomId} 开始成功！`);

        // 初始化所有玩家的位置（分散在地图上）
        const positions = generatePlayerPositions(room.getPlayerCount());
        let positionIndex = 0;

        for (const [playerId, player] of room.players) {
            const pos = positions[positionIndex++];
            player.x = pos.x;
            player.y = pos.y;
            player.alive = true;
            player.losses = 0;
            player.score = 100;
        }

        const roomStatus = room.getRoomStatus();
        console.log('房间状态:', roomStatus);

        io.to(roomId).emit('gameStarted', {
            room: roomStatus
        });

        // 启动游戏循环（生存奖励等）
        startGameLoop(roomId);
    } else {
        console.log(`游戏 ${roomId} 开始失败`);
    }
}

// 生成玩家初始位置
function generatePlayerPositions(playerCount) {
    const positions = [];
    const centerX = 500;
    const centerY = 500;
    const radius = 200;

    for (let i = 0; i < playerCount; i++) {
        const angle = (Math.PI * 2 * i) / playerCount;
        positions.push({
            x: Math.round(centerX + Math.cos(angle) * radius),
            y: Math.round(centerY + Math.sin(angle) * radius)
        });
    }

    return positions;
}

// 游戏循环
function startGameLoop(roomId) {
    const room = gameRooms.get(roomId);
    if (!room) return;

    // 每30秒发放生存奖励
    room.survivalBonusInterval = setInterval(() => {
        if (room.status !== 'active') {
            clearInterval(room.survivalBonusInterval);
            return;
        }

        // 给所有存活玩家发放奖励
        let aliveCount = 0;
        for (const [playerId, player] of room.players) {
            if (player.alive) {
                player.score += 5;
                aliveCount++;

                io.to(playerId).emit('survivalBonus', {
                    amount: 5,
                    newScore: player.score
                });
            }
        }

        // 检查游戏是否结束
        if (aliveCount <= 1) {
            endGame(roomId);
        }

        // 更新所有玩家房间状态
        io.to(roomId).emit('roomUpdate', room.getRoomStatus());

    }, 30000);
}

// 游戏结束
function endGame(roomId) {
    const room = gameRooms.get(roomId);
    if (!room) return;

    room.status = 'finished';
    room.finishedAt = new Date();

    // 清理定时器
    if (room.survivalBonusInterval) {
        clearInterval(room.survivalBonusInterval);
    }

    // 计算最终排名
    const rankings = [];
    for (const [playerId, player] of room.players) {
        rankings.push({
            playerId: playerId,
            username: player.username,
            score: player.score,
            alive: player.alive,
            finalRank: player.alive ? 1 : 2
        });
    }

    // 按分数排序
    rankings.sort((a, b) => b.score - a.score);

    // 设置排名
    rankings.forEach((player, index) => {
        player.rank = index + 1;
    });

    io.to(roomId).emit('gameOver', {
        rankings: rankings,
        winner: rankings[0]
    });

    console.log(`游戏 ${roomId} 结束，获胜者: ${rankings[0].username}`);
}

// 定期清理空房间
setInterval(() => {
    for (const [roomId, room] of gameRooms) {
        if (room.getPlayerCount() === 0) {
            gameRooms.delete(roomId);
            console.log(`清理空房间: ${roomId}`);
        }
    }
}, 60000); // 每分钟清理一次

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`🎮 大逃杀21点游戏服务器启动成功！`);
    console.log(`📡 服务器地址: http://localhost:${PORT}`);
    console.log(`👥 等待玩家加入...`);
});