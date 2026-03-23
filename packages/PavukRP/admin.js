// packages/PavukRP/admin.js

const mysql = require('mysql');
const dbConfig = {
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'ai_rp'
};

function query(sql, params = []) {
    return new Promise((resolve, reject) => {
        const connection = mysql.createConnection(dbConfig);
        connection.query(sql, params, (err, result) => {
            connection.end();
            if (err) reject(err);
            else resolve(result);
        });
    });
}

const { updatePlayerCash, updatePlayerBank } = require('./hud');

function isAdmin(player, level = 1) {
    return player.loggedIn && player.adminLevel >= level;
}

function findPlayerByCharId(charId) {
    return mp.players.toArray().find(p => p.charId === parseInt(charId));
}

// ------------------------------------------------------------
// Команда /kick [статический ID] [причина] – кикнуть (ур.1+)
// ------------------------------------------------------------
mp.events.addCommand('kick', (player, _, charId, ...reasonArr) => {
    if (!isAdmin(player, 1)) return;
    const target = findPlayerByCharId(parseInt(charId));
    if (!target) return player.outputChatBox(`!{#FF0000}Игрок со статическим ID ${charId} не найден онлайн.`);
    const reason = reasonArr.join(' ') || 'не указана';
    target.outputChatBox(`!{#FF0000}Вы были кикнуты администратором ${player.name}. Причина: ${reason}`);
    target.kick(`Кикнут администратором ${player.name}. Причина: ${reason}`);
    mp.players.broadcast(`!{#FFFF00}Администратор ${player.name} кикнул игрока ${target.name}. Причина: ${reason}`);
});

// ------------------------------------------------------------
// Команда /ban [статический ID] [время] [причина] – бан персонажа (ур.2+)
// ------------------------------------------------------------
mp.events.addCommand('ban', async (player, _, charId, timeStr, ...reasonArr) => {
    if (!isAdmin(player, 2)) return;
    const target = findPlayerByCharId(parseInt(charId));
    if (!target || !target.accountId) return player.outputChatBox(`!{#FF0000}Игрок со статическим ID ${charId} не найден онлайн.`);
    const reason = reasonArr.join(' ') || 'не указана';
    let expireTime = null;
    if (timeStr !== 'perm') {
        const match = timeStr.match(/^(\d+)([hd])$/);
        if (!match) return player.outputChatBox("!{#FF0000}Неверный формат времени. Используйте: 1h, 2d, 7d, perm");
        const amount = parseInt(match[1]);
        const unit = match[2];
        const now = new Date();
        if (unit === 'h') now.setHours(now.getHours() + amount);
        if (unit === 'd') now.setDate(now.getDate() + amount);
        expireTime = now;
    }
    try {
        await query('UPDATE characters SET banned_until = ? WHERE id = ?', [expireTime, target.charId]);
        target.outputChatBox(`!{#FF0000}Ваш персонаж забанен. Причина: ${reason}${expireTime ? ' до ' + expireTime.toLocaleString() : ' навсегда'}`);
        target.kick(`Персонаж забанен. Причина: ${reason}`);
        mp.players.broadcast(`!{#FFFF00}Администратор ${player.name} забанил персонажа ${target.name}. Причина: ${reason}`);
    } catch (e) {
        console.error(e);
        player.outputChatBox('!{#FF0000}Ошибка бана.');
    }
});

// ------------------------------------------------------------
// Команда /hardban [статический ID] [время] [причина] – бан аккаунта (ур.2+)
// ------------------------------------------------------------
mp.events.addCommand('hardban', async (player, _, charId, timeStr, ...reasonArr) => {
    if (!isAdmin(player, 2)) return;
    const target = findPlayerByCharId(parseInt(charId));
    if (!target || !target.accountId) return player.outputChatBox(`!{#FF0000}Игрок со статическим ID ${charId} не найден онлайн.`);
    const reason = reasonArr.join(' ') || 'не указана';
    let expireTime = null;
    if (timeStr !== 'perm') {
        const match = timeStr.match(/^(\d+)([hd])$/);
        if (!match) return player.outputChatBox("!{#FF0000}Неверный формат времени. Используйте: 1h, 2d, 7d, perm");
        const amount = parseInt(match[1]);
        const unit = match[2];
        const now = new Date();
        if (unit === 'h') now.setHours(now.getHours() + amount);
        if (unit === 'd') now.setDate(now.getDate() + amount);
        expireTime = now;
    }
    try {
        await query(
            'INSERT INTO bans (account_id, reason, admin_name, expire_time) VALUES (?, ?, ?, ?)',
            [target.accountId, reason, player.name, expireTime]
        );
        target.outputChatBox(`!{#FF0000}Ваш аккаунт заблокирован. Причина: ${reason}${expireTime ? ' до ' + expireTime.toLocaleString() : ' навсегда'}`);
        target.kick(`Аккаунт заблокирован. Причина: ${reason}`);
        mp.players.broadcast(`!{#FFFF00}Администратор ${player.name} заблокировал аккаунт игрока ${target.name}. Причина: ${reason}`);
    } catch (e) {
        console.error(e);
        player.outputChatBox('!{#FF0000}Ошибка хардбана.');
    }
});

// ------------------------------------------------------------
// Команда /unban [логин] – разбан аккаунта (ур.3)
// ------------------------------------------------------------
mp.events.addCommand('unban', async (player, _, login) => {
    if (!isAdmin(player, 3)) return;
    if (!login) return player.outputChatBox('Использование: /unban [логин]');
    try {
        const accounts = await query('SELECT id FROM accounts WHERE login = ?', [login]);
        if (accounts.length === 0) return player.outputChatBox('!{#FF0000}Аккаунт не найден.');
        await query('DELETE FROM bans WHERE account_id = ?', [accounts[0].id]);
        player.outputChatBox(`!{#00FF00}Аккаунт ${login} разблокирован.`);
    } catch (e) {
        console.error(e);
        player.outputChatBox('!{#FF0000}Ошибка разбана.');
    }
});

// ------------------------------------------------------------
// Команда /mute [статический ID] [время] – мут (ур.1+)
// ------------------------------------------------------------
mp.events.addCommand('mute', (player, _, charId, timeStr) => {
    if (!isAdmin(player, 1)) return;
    const target = findPlayerByCharId(parseInt(charId));
    if (!target || !target.charId) return player.outputChatBox(`!{#FF0000}Игрок не найден.`);
    let expireTime = null;
    if (timeStr !== 'perm') {
        const match = timeStr.match(/^(\d+)([mh])$/);
        if (!match) return player.outputChatBox("!{#FF0000}Формат: 5m, 1h, perm");
        const amount = parseInt(match[1]);
        const unit = match[2];
        const now = Date.now();
        if (unit === 'm') expireTime = now + amount * 60 * 1000;
        if (unit === 'h') expireTime = now + amount * 60 * 60 * 1000;
    }
    target.muteExpire = expireTime;
    target.outputChatBox(`!{#FF0000}Вы замучены администратором ${player.name}.${expireTime ? ' до ' + new Date(expireTime).toLocaleTimeString() : ' навсегда'}`);
    player.outputChatBox(`!{#00FF00}Игрок ${target.name} замучен.`);
});

// ------------------------------------------------------------
// Команда /unmute [статический ID] – снять мут (ур.1+)
// ------------------------------------------------------------
mp.events.addCommand('unmute', (player, _, charId) => {
    if (!isAdmin(player, 1)) return;
    const target = findPlayerByCharId(parseInt(charId));
    if (!target || !target.charId) return player.outputChatBox(`!{#FF0000}Игрок не найден.`);
    if (target.muteExpire) {
        target.muteExpire = null;
        target.outputChatBox(`!{#00FF00}Ваш мут снят администратором ${player.name}.`);
        player.outputChatBox(`!{#00FF00}Мут с игрока ${target.name} снят.`);
    } else {
        player.outputChatBox(`!{#FF0000}Игрок не в муте.`);
    }
});

// ------------------------------------------------------------
// Команда /freeze [статический ID] – заморозить игрока (ур.1+)
// ------------------------------------------------------------
mp.events.addCommand('freeze', (player, _, charId) => {
    if (!isAdmin(player, 1)) return;
    const target = findPlayerByCharId(parseInt(charId));
    if (!target) return player.outputChatBox(`!{#FF0000}Игрок не найден.`);
    target.freeze(true);
    target.outputChatBox(`!{#FFFF00}Вы заморожены администратором ${player.name}.`);
    player.outputChatBox(`!{#00FF00}Игрок ${target.name} заморожен.`);
});

// ------------------------------------------------------------
// Команда /unfreeze [статический ID] – разморозить игрока (ур.1+)
// ------------------------------------------------------------
mp.events.addCommand('unfreeze', (player, _, charId) => {
    if (!isAdmin(player, 1)) return;
    const target = findPlayerByCharId(parseInt(charId));
    if (!target) return player.outputChatBox(`!{#FF0000}Игрок не найден.`);
    target.freeze(false);
    target.outputChatBox(`!{#FFFF00}Вы разморожены администратором ${player.name}.`);
    player.outputChatBox(`!{#00FF00}Игрок ${target.name} разморожен.`);
});

// ------------------------------------------------------------
// Команда /setadmin [статический ID] [уровень] – выдать админку (ур.3)
// ------------------------------------------------------------
mp.events.addCommand('setadmin', async (player, _, charId, levelStr) => {
    if (!isAdmin(player, 3)) return;
    const target = findPlayerByCharId(parseInt(charId));
    if (!target || !target.accountId) return player.outputChatBox(`!{#FF0000}Игрок не найден.`);
    const level = parseInt(levelStr);
    if (isNaN(level) || level < 0 || level > 3) return player.outputChatBox('!{#FF0000}Уровень должен быть от 0 до 3.');
    try {
        await query('UPDATE accounts SET admin = ? WHERE id = ?', [level, target.accountId]);
        target.adminLevel = level;
        target.outputChatBox(`!{#FFFF00}Вам выдан уровень администратора ${level} администратором ${player.name}.`);
        player.outputChatBox(`!{#00FF00}Уровень администратора для ${target.name} установлен на ${level}.`);
    } catch (e) {
        console.error(e);
        player.outputChatBox('!{#FF0000}Ошибка при установке админки.');
    }
});

// ------------------------------------------------------------
// Команда /tp [x] [y] [z] – телепорт (ур.1+)
// ------------------------------------------------------------
mp.events.addCommand('tp', (player, _, x, y, z) => {
    if (!isAdmin(player, 1)) return;
    if (!x || !y || !z) return player.outputChatBox('Использование: /tp [x] [y] [z]');
    player.position = new mp.Vector3(parseFloat(x), parseFloat(y), parseFloat(z));
    player.outputChatBox(`!{#00FF00}Телепортирован на ${x}, ${y}, ${z}`);
});

// ------------------------------------------------------------
// Команда /tpto [динамический ID] – телепорт к игроку (ур.1+)
// ------------------------------------------------------------
mp.events.addCommand('tpto', (player, _, dynId) => {
    if (!isAdmin(player, 1)) return;
    const targetId = parseInt(dynId) - 1;
    const target = mp.players.at(targetId);
    if (!target) return player.outputChatBox(`!{#FF0000}Игрок с динамическим ID ${dynId} не найден.`);
    player.position = target.position;
    player.outputChatBox(`!{#00FF00}Телепортирован к ${target.name}.`);
});

// ------------------------------------------------------------
// Команда /goto – синоним /tpto (ур.1+)
// ------------------------------------------------------------
mp.events.addCommand('goto', (player, _, dynId) => {
    mp.events.callCommand(player, 'tpto', dynId);
});

// ------------------------------------------------------------
// Команда /bring [динамический ID] – притянуть игрока (ур.1+)
// ------------------------------------------------------------
mp.events.addCommand('bring', (player, _, dynId) => {
    if (!isAdmin(player, 1)) return;
    const targetId = parseInt(dynId) - 1;
    const target = mp.players.at(targetId);
    if (!target) return player.outputChatBox(`!{#FF0000}Игрок с динамическим ID ${dynId} не найден.`);
    target.position = player.position;
    target.outputChatBox(`!{#FFFF00}Администратор ${player.name} притянул вас к себе.`);
    player.outputChatBox(`!{#00FF00}Притянули ${target.name}.`);
});

// ------------------------------------------------------------
// БАНКОВСКИЕ АДМИН-КОМАНДЫ
// ------------------------------------------------------------
mp.events.addCommand('givebank', async (player, _, charIdStr, amountStr) => {
    if (!isAdmin(player, 3)) return player.outputChatBox("!{#FF0000}Недостаточно прав.");
    const charId = parseInt(charIdStr);
    const amount = parseInt(amountStr);
    if (isNaN(charId) || isNaN(amount) || amount <= 0) return player.outputChatBox("!{#FF0000}Использование: /givebank [charId] [сумма]");

    const account = await query('SELECT id, balance FROM bank_accounts WHERE character_id = ?', [charId]);
    if (!account.length) return player.outputChatBox("!{#FF0000}У персонажа нет банковского счёта.");

    const newBalance = account[0].balance + amount;
    await query('UPDATE bank_accounts SET balance = ? WHERE id = ?', [newBalance, account[0].id]);

    const targetPlayer = mp.players.toArray().find(p => p.charId === charId);
    if (targetPlayer) {
        updatePlayerBank(targetPlayer, newBalance);
        targetPlayer.outputChatBox(`!{#00FF00}Администратор выдал вам ${amount}$ на банковский счёт.`);
    }
    player.outputChatBox(`!{#00FF00}Выдано ${amount}$ на счёт персонажа ${charId}.`);
});

mp.events.addCommand('takebank', async (player, _, charIdStr, amountStr) => {
    if (!isAdmin(player, 3)) return player.outputChatBox("!{#FF0000}Недостаточно прав.");
    const charId = parseInt(charIdStr);
    const amount = parseInt(amountStr);
    if (isNaN(charId) || isNaN(amount) || amount <= 0) return player.outputChatBox("!{#FF0000}Использование: /takebank [charId] [сумма]");

    const account = await query('SELECT id, balance FROM bank_accounts WHERE character_id = ?', [charId]);
    if (!account.length) return player.outputChatBox("!{#FF0000}У персонажа нет банковского счёта.");
    if (account[0].balance < amount) return player.outputChatBox("!{#FF0000}Недостаточно средств на счёте.");

    const newBalance = account[0].balance - amount;
    await query('UPDATE bank_accounts SET balance = ? WHERE id = ?', [newBalance, account[0].id]);

    const targetPlayer = mp.players.toArray().find(p => p.charId === charId);
    if (targetPlayer) {
        updatePlayerBank(targetPlayer, newBalance);
        targetPlayer.outputChatBox(`!{#FF0000}Администратор забрал ${amount}$ с вашего банковского счёта.`);
    }
    player.outputChatBox(`!{#00FF00}Забрано ${amount}$ со счёта персонажа ${charId}.`);
});

mp.events.addCommand('createatm', async (player, _, name) => {
    if (!isAdmin(player, 2)) return player.outputChatBox("!{#FF0000}Недостаточно прав.");
    const pos = player.position;
    const atmName = name || 'Банкомат';
    await query('INSERT INTO atms (pos_x, pos_y, pos_z, dimension, name) VALUES (?, ?, ?, ?, ?)',
        [pos.x, pos.y, pos.z, player.dimension, atmName]);
    player.outputChatBox(`!{#00FF00}Банкомат "${atmName}" создан.`);
});

// ------------------------------------------------------------
// Команда /admin – справка по админ-командам
// ------------------------------------------------------------
mp.events.addCommand('admin', (player) => {
    if (!isAdmin(player, 1)) return;
    const commands = [
        "/kick [статический ID] [причина] — кикнуть (ур.1+)",
        "/ban [статический ID] [время] [причина] — бан персонажа (ур.2+)",
        "/hardban [статический ID] [время] [причина] — бан аккаунта (ур.2+)",
        "/unban [логин] — разбанить аккаунт (ур.3)",
        "/mute [статический ID] [время] — замутить (ур.1+)",
        "/unmute [статический ID] — снять мут (ур.1+)",
        "/freeze [статический ID] — заморозить (ур.1+)",
        "/unfreeze [статический ID] — разморозить (ур.1+)",
        "/tp [x] [y] [z] — телепорт (ур.1+)",
        "/tpto /goto [динамический ID] — телепорт к игроку (ур.1+)",
        "/bring [динамический ID] — притянуть игрока (ур.1+)",
        "/setadmin [статический ID] [0-3] — выдать админку (ур.3)",
        "/givebank [charId] [сумма] — выдать на счёт (ур.3)",
        "/takebank [charId] [сумма] — забрать со счёта (ур.3)",
        "/createatm [название] — создать банкомат (ур.2+)",
        "/admin — эта справка"
    ];
    player.outputChatBox("!{#00FFFF}=== Административные команды ===");
    commands.forEach(cmd => player.outputChatBox(cmd));
    player.outputChatBox("!{#00FFFF}================================");
});

// Проверка мута при отправке сообщения (должен быть в chat.js, но для надёжности оставим и здесь)
mp.events.add('playerChat', (player, message) => {
    if (player.muteExpire && player.muteExpire > Date.now()) {
        player.outputChatBox('!{#FF0000}Вы в муте.');
        return false;
    }
    if (player.muteExpire === null) {
        player.outputChatBox('!{#FF0000}Вы в муте (навсегда).');
        return false;
    }
    return true;
});

console.log('[ADMIN] Административные команды загружены (включая банковские)');