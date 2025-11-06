class Player {
    constructor(id, username, socketId) {
        this.id = id;
        this.username = username;
        this.socketId = socketId;
        this.points = 200;       // 初始积分
        this.losses = 0;         // 失败次数
        this.x = 500;           // 地图X坐标 (地图中心)
        this.y = 500;           // 地图Y坐标 (地图中心)
        this.alive = true;      // 是否存活
        this.lastSurvivalBonus = null;  // 上次获得存活奖励时间
        this.inBattle = false;  // 是否正在战斗中
        this.hand = [];         // 21点手牌
        this.handValue = 0;     // 手牌点数
    }

    // 移动玩家
    move(newX, newY) {
        this.x = Math.max(0, Math.min(1000, newX));  // 限制在0-1000范围内
        this.y = Math.max(0, Math.min(1000, newY));
    }

    // 计算与另一个玩家的距离
    distanceTo(otherPlayer) {
        const dx = this.x - otherPlayer.x;
        const dy = this.y - otherPlayer.y;
        return Math.sqrt(dx * dx + dy * dy);
    }

    // 检查是否在相遇范围内 (50像素内)
    canEncounter(otherPlayer) {
        return this.distanceTo(otherPlayer) <= 50 &&
               this.alive &&
               otherPlayer.alive &&
               !this.inBattle &&
               !otherPlayer.inBattle;
    }

    // 失败一次
    lose() {
        this.losses++;
        if (this.losses >= 3) {  // 简化版：3次失败就淘汰
            this.alive = false;
        }
    }

    // 获得存活奖励
    receiveSurvivalBonus(amount = 10) {
        if (this.alive) {
            this.points += amount;
            this.lastSurvivalBonus = new Date();
            return true;
        }
        return false;
    }

    // 开始21点游戏
    startBlackjack() {
        this.inBattle = true;
        this.hand = [];
        this.handValue = 0;
        this.hasStood = false; // 重置停牌状态
    }

    // 添加手牌
    addCard(card) {
        this.hand.push(card);
        this.calculateHandValue();
    }

    // 计算手牌点数
    calculateHandValue() {
        let value = 0;
        let aces = 0;

        for (const card of this.hand) {
            if (card.rank === 'A') {
                aces++;
                value += 11;
            } else if (['K', 'Q', 'J'].includes(card.rank)) {
                value += 10;
            } else {
                value += parseInt(card.rank);
            }
        }

        // 处理A的特殊情况
        while (value > 21 && aces > 0) {
            value -= 10;
            aces--;
        }

        this.handValue = value;
        return value;
    }

    // 检查是否爆牌
    isBusted() {
        return this.handValue > 21;
    }

    // 清空手牌，结束战斗状态
    endBattle() {
        this.inBattle = false;
        this.hand = [];
        this.handValue = 0;
        this.hasStood = false; // 清除停牌标记
    }

    // 获取玩家状态信息
    getStatus() {
        return {
            id: this.id,
            username: this.username,
            points: this.points,
            losses: this.losses,
            x: this.x,
            y: this.y,
            alive: this.alive,
            inBattle: this.inBattle,
            handValue: this.handValue,
            lastSurvivalBonus: this.lastSurvivalBonus
        };
    }
}

module.exports = Player;