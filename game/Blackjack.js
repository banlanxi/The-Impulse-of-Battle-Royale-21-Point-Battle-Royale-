class Blackjack {
    constructor() {
        this.deck = [];
        this.initializeDeck();
    }

    // 初始化一副牌
    initializeDeck() {
        const suits = ['♠', '♥', '♦', '♣'];
        const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

        this.deck = [];
        for (const suit of suits) {
            for (const rank of ranks) {
                this.deck.push({
                    suit: suit,
                    rank: rank,
                    value: this.getCardValue(rank)
                });
            }
        }
        this.shuffleDeck();
    }

    // 获取牌面值
    getCardValue(rank) {
        if (rank === 'A') return 11;
        if (['K', 'Q', 'J'].includes(rank)) return 10;
        return parseInt(rank);
    }

    // 洗牌
    shuffleDeck() {
        for (let i = this.deck.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [this.deck[i], this.deck[j]] = [this.deck[j], this.deck[i]];
        }
    }

    // 抽一张牌
    drawCard() {
        if (this.deck.length === 0) {
            this.initializeDeck();  // 牌用完时重新洗牌
        }
        return this.deck.pop();
    }

    // 开始新游戏，给两个玩家发牌
    startGame(player1, player2) {
        // 清空之前的手牌
        player1.startBlackjack();
        player2.startBlackjack();

        // 每人发两张牌
        player1.addCard(this.drawCard());
        player1.addCard(this.drawCard());
        player2.addCard(this.drawCard());
        player2.addCard(this.drawCard());
    }

    // 玩家要牌
    hit(player) {
        if (!player.inBattle) return false;

        // 先检查是否已经达到最大手牌数（6张）
        if (player.hand.length >= 6) {
            return false; // 已达到最大手牌数，不能再要牌
        }
        
        // 发一张新牌
        player.addCard(this.drawCard());
        
        // 发牌后再次检查是否达到6张
        if (player.hand.length >= 6) {
            return false; // 达到最大手牌数
        }
        
        return true; // 可以继续要牌
    }

    // 玩家停牌
    stand(player) {
        // 玩家选择停牌，不需要特殊处理
        return true;
    }

    // 判断游戏结果
    determineWinner(player1, player2) {
        const p1Value = player1.handValue;
        const p2Value = player2.handValue;
        const p1Busted = player1.isBusted();
        const p2Busted = player2.isBusted();

        // 新规则：即使爆牌也可以继续要牌
        // 判定规则：
        // 1. 都没爆牌：点数大的赢
        // 2. 都爆牌：点数小的赢（更接近21点）
        // 3. 一方爆牌一方没爆：没爆牌的赢
        
        // 都没爆牌，比较点数（越大越好，最大21）
        if (!p1Busted && !p2Busted) {
            if (p1Value === p2Value) {
                return null;  // 平局
            }
            return p1Value > p2Value ? player1 : player2;
        }
        
        // 玩家1爆牌，玩家2没爆牌
        if (p1Busted && !p2Busted) {
            return player2;
        }
        
        // 玩家2爆牌，玩家1没爆牌
        if (!p1Busted && p2Busted) {
            return player1;
        }
        
        // 都爆牌，点数越小越好（更接近21）
        if (p1Busted && p2Busted) {
            if (p1Value === p2Value) {
                return null;  // 平局
            }
            return p1Value < p2Value ? player1 : player2;
        }
        
        return null; // 理论上不会到这里
    }

    // 计算赌注 (输家拿出25%的积分给赢家)
    calculateWager(loser) {
        const wager = Math.floor(loser.points * 0.25);
        return Math.max(wager, 10);  // 最少10分
    }

    // 执行积分转移
    transferPoints(winner, loser) {
        const wager = this.calculateWager(loser);
        loser.points -= wager;
        winner.points += wager;

        return {
            winner: winner.username,
            loser: loser.username,
            wager: wager,
            winnerPoints: winner.points,
            loserPoints: loser.points
        };
    }

    // 获取游戏状态
    getGameState(player1, player2) {
        return {
            player1: {
                username: player1.username,
                hand: player1.hand,
                handValue: player1.handValue,
                alive: !player1.isBusted()
            },
            player2: {
                username: player2.username,
                hand: player2.hand,
                handValue: player2.handValue,
                alive: !player2.isBusted()
            }
        };
    }
}

module.exports = Blackjack;