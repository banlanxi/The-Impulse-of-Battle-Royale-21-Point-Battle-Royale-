# 停牌问题修复说明

## 修复的问题
当两个玩家都停牌后，游戏没有继续进行判定和结束对战。

## 修复内容

### 1. Player.js
- ✅ 在 `startBlackjack()` 中添加 `this.hasStood = false` 初始化
- ✅ 在 `endBattle()` 中添加 `this.hasStood = false` 清理

### 2. server.js
- ✅ 修复 `blackjackHit` 事件处理：当玩家爆牌时，正确发送 `battleEnded` 事件
- ✅ 简化 `blackjackStand` 事件处理：当双方都停牌后，向整个房间发送 `battleEnded` 事件

### 3. game.js (客户端)
- ✅ 修复 `handleBattleEnded` 方法：正确解析服务器发送的数据结构
- ✅ 支持处理 `transfer` 对象中的积分更新

## 修复后的流程

### 正常停牌流程：
1. 玩家A按"停牌" → 服务器标记 `player.hasStood = true`
2. 服务器检查对手B是否已停牌或爆牌
3. 如果B还未停牌 → 通知B继续行动
4. 玩家B按"停牌" → 服务器标记 `playerB.hasStood = true`
5. 服务器检测到双方都停牌 → 调用 `endBattle('completed')`
6. 服务器向整个房间发送 `battleEnded` 事件
7. 客户端收到事件 → 显示结果 → 3秒后返回地图

### 爆牌流程：
1. 玩家A按"要牌" → 服务器调用 `playerHit()`
2. 玩家爆牌 → `playerHit()` 返回 `endBattle('busted')` 的结果
3. 服务器检测到 `result.message` 存在 → 发送 `battleEnded` 事件
4. 客户端处理结果，显示"XX爆牌输了"

## 测试步骤

1. 启动服务器：`node server.js`
2. 打开两个浏览器窗口
3. 两个玩家加入游戏
4. 测试场景A（都停牌）：
   - 玩家1要牌几次后停牌
   - 玩家2要牌几次后停牌
   - ✅ 验证：应该自动判定输赢并返回地图
5. 测试场景B（爆牌）：
   - 玩家1一直要牌直到爆牌（超过21点）
   - ✅ 验证：应该立即判定玩家1输，玩家2赢
6. 测试场景C（混合）：
   - 玩家1停牌
   - 玩家2继续要牌直到爆牌
   - ✅ 验证：应该判定玩家1赢

## 注意事项
- 每次新的对战开始时，`hasStood` 标记会自动重置为 `false`
- 对战结束后，双方的战斗状态会被清理
- 积分转移使用 transfer 对象中的 winnerPoints 和 loserPoints
