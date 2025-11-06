const Player = require('./Player');
const Blackjack = require('./Blackjack');

class GameRoom {
    constructor(roomId, maxPlayers = 2) {  // 简化版改为2人制
        this.id = roomId;
        this.maxPlayers = maxPlayers;
        this.players = new Map();  // playerId -> Player
        this.status = 'waiting';   // waiting, active, finished
        this.blackjack = new Blackjack();
        this.createdAt = new Date();
        this.startedAt = null;
        this.finishedAt = null;
        this.survivalBonusInterval = null;
        this.currentBattles = new Map();  // 进行中的对战
    }

    // 添加玩家到房间
    addPlayer(playerId, username, socketId) {
        if (this.players.size >= this.maxPlayers) {
            return false;
        }

        const player = new Player(playerId, username, socketId);
        this.players.set(playerId, player);
        return player;
    }

    // 移除玩家
    removePlayer(playerId) {
        return this.players.delete(playerId);
    }

    // 获取房间中的玩家数量
    getPlayerCount() {
        return this.players.size;
    }

    // 检查房间是否已满
    isFull() {
        return this.players.size >= this.maxPlayers;
    }

    // 开始游戏
    startGame() {
        if (this.status !== 'waiting' || this.players.size < 2) {
            return false;
        }

        this.status = 'active';
        this.startedAt = new Date();

        // 随机分布玩家位置
        this.randomizePlayerPositions();

        // 开始存活奖励计时器 (每30秒获得10分)
        this.startSurvivalBonus();

        return true;
    }

    // 随机分布玩家位置
    randomizePlayerPositions() {
        for (const player of this.players.values()) {
            player.x = Math.random() * 1000;  // 0-1000范围
            player.y = Math.random() * 1000;
        }
    }

    // 开始存活奖励
    startSurvivalBonus() {
        this.survivalBonusInterval = setInterval(() => {
            for (const player of this.players.values()) {
                if (player.alive) {
                    player.receiveSurvivalBonus(10);
                }
            }
        }, 30000);  // 每30秒
    }

    // 停止存活奖励
    stopSurvivalBonus() {
        if (this.survivalBonusInterval) {
            clearInterval(this.survivalBonusInterval);
            this.survivalBonusInterval = null;
        }
    }

    // 移动玩家
    movePlayer(playerId, newX, newY) {
        const player = this.players.get(playerId);
        if (player && player.alive && !player.inBattle) {
            player.move(newX, newY);
            return true;
        }
        return false;
    }

    // 检查玩家是否可以相遇
    checkEncounters(playerId) {
        const player = this.players.get(playerId);
        if (!player || !player.alive || player.inBattle) {
            return [];
        }

        const encounters = [];
        for (const [otherId, otherPlayer] of this.players) {
            if (otherId !== playerId && player.canEncounter(otherPlayer)) {
                encounters.push(otherPlayer);
            }
        }

        return encounters;
    }

    // 发起21点挑战
    initiateBattle(challengerId, defenderId) {
        const challenger = this.players.get(challengerId);
        const defender = this.players.get(defenderId);

        if (!challenger || !defender || !challenger.alive || !defender.alive) {
            return false;
        }

        if (challenger.inBattle || defender.inBattle) {
            return false;
        }

        // 开始21点游戏
        this.blackjack.startGame(challenger, defender);

        // 记录对战
        this.currentBattles.set(challengerId, defenderId);
        this.currentBattles.set(defenderId, challengerId);

        return {
            gameState: this.blackjack.getGameState(challenger, defender),
            battleId: `${challengerId}-${defenderId}`
        };
    }

    // 玩家要牌
    playerHit(playerId) {
        const player = this.players.get(playerId);
        if (!player || !player.inBattle) {
            return false;
        }

        const canContinue = this.blackjack.hit(player);

        if (!canContinue) {
            // 达到最大手牌数（6张），自动停牌
            player.hasStood = true;
            
            // 检查对手是否也已停牌
            const opponentId = this.currentBattles.get(playerId);
            const opponent = this.players.get(opponentId);
            
            if (opponent && (opponent.hasStood || opponent.hand.length >= 6)) {
                // 双方都停牌或达到最大手牌数，结束战斗
                return this.endBattle(playerId, 'completed');
            }
            
            return {
                hand: player.hand,
                handValue: player.handValue,
                maxCards: true, // 标记已达到最大手牌数
                message: '已达到最大手牌数（6张），自动停牌'
            };
        }

        return {
            hand: player.hand,
            handValue: player.handValue,
            canContinue: true
        };
    }

    // 玩家停牌
    playerStand(playerId) {
        const player = this.players.get(playerId);
        if (!player || !player.inBattle) {
            return false;
        }

        this.blackjack.stand(player);
        player.hasStood = true; // 标记玩家已停牌

        const opponentId = this.currentBattles.get(playerId);
        const opponent = this.players.get(opponentId);

        if (!opponent || !opponent.inBattle) {
            return false;
        }

        // 如果对手已经停牌，或者对手不能再要牌（爆牌），结束战斗
        if (opponent.hasStood || opponent.isBusted()) {
            return this.endBattle(playerId, 'completed');
        }

        // 否则等待对手行动
        return true;
    }

    // 结束战斗
    endBattle(playerId, reason) {
        const player = this.players.get(playerId);
        const opponentId = this.currentBattles.get(playerId);
        const opponent = this.players.get(opponentId);

        if (!player || !opponent) {
            return false;
        }

        let winner = null;
        let loser = null;
        let result = null;

        if (reason === 'busted') {
            // 爆牌直接输
            winner = opponent;
            loser = player;
            result = `${player.username} 爆牌输了！`;
        } else {
            // 正常判定
            winner = this.blackjack.determineWinner(player, opponent);
            loser = winner === player ? opponent : player;

            if (winner) {
                result = `${winner.username} 赢得了这场对决！`;
            } else {
                result = '平局！';
            }
        }

        // 先保存双方的手牌信息（在清理之前）
        const finalHands = {
            player1: {
                username: player.username,
                hand: [...player.hand], // 复制数组，避免引用问题
                handValue: player.handValue
            },
            player2: {
                username: opponent.username,
                hand: [...opponent.hand], // 复制数组，避免引用问题
                handValue: opponent.handValue
            }
        };

        // 处理积分和失败次数
        if (winner && loser) {
            const transferResult = this.blackjack.transferPoints(winner, loser);
            loser.lose();

            result = {
                message: result,
                transfer: transferResult,
                loserEliminated: !loser.alive,
                finalHands: finalHands // 使用之前保存的手牌信息
            };
        } else {
            // 平局时也要返回手牌信息
            result = {
                message: result || '平局！',
                finalHands: finalHands
            };
        }

        // 清理战斗状态（在保存手牌信息之后）
        player.endBattle();
        opponent.endBattle();
        this.currentBattles.delete(playerId);
        this.currentBattles.delete(opponentId);

        // 检查游戏是否结束
        this.checkGameEnd();

        return result;
    }

    // 检查游戏是否结束
    checkGameEnd() {
        const alivePlayers = Array.from(this.players.values()).filter(p => p.alive);

        if (alivePlayers.length <= 1) {
            this.endGame(alivePlayers[0] || null);
        }
    }

    // 结束游戏
    endGame(winner = null) {
        this.status = 'finished';
        this.finishedAt = new Date();
        this.stopSurvivalBonus();

        // 清理所有战斗状态
        for (const player of this.players.values()) {
            player.endBattle();
        }
        this.currentBattles.clear();

        return {
            winner: winner ? winner.username : null,
            finalStandings: this.getFinalStandings()
        };
    }

    // 获取最终排名
    getFinalStandings() {
        const standings = Array.from(this.players.values())
            .map(player => ({
                username: player.username,
                points: player.points,
                losses: player.losses,
                alive: player.alive
            }))
            .sort((a, b) => {
                // 存活者优先
                if (a.alive !== b.alive) return b.alive - a.alive;
                // 按积分排序
                return b.points - a.points;
            });

        return standings;
    }

    // 获取房间状态
    getRoomStatus() {
        const players = Array.from(this.players.values()).map(p => p.getStatus());

        return {
            id: this.id,
            status: this.status,
            playerCount: this.players.size,
            maxPlayers: this.maxPlayers,
            players: players,
            createdAt: this.createdAt,
            startedAt: this.startedAt,
            finishedAt: this.finishedAt
        };
    }

    // 获取存活玩家数量
    getAlivePlayerCount() {
        return Array.from(this.players.values()).filter(p => p.alive).length;
    }
}

module.exports = GameRoom;