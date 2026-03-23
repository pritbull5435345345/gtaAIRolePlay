// packages/PavukRP/admin/admin_panel.js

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

const frozenPlayers = new Map();
const { updatePlayerCash, updatePlayerBank } = require('../hud'); // HUD UPDATE

function checkAdmin(player, requiredLevel = 1) {
    if (!player.loggedIn || player.adminLevel < requiredLevel) {
        if (player) player.outputChatBox("!{#FF0000}Недостаточно прав.");
        return false;
    }
    return true;
}

function sendPlayerList(admin) {
    const players = mp.players.toArray().filter(p => p.loggedIn && p.charId);
    const list = players.map(p => ({
        charId: p.charId,
        accountId: p.accountId,
        name: p.name,
        adminLevel: p.adminLevel || 0,
        health: Math.floor(p.health),
        armour: Math.floor(p.armour),
        cash: p.cash || 0,
        bank: p.bank || 0,
        isFrozen: frozenPlayers.has(p.accountId)
    }));
    admin.call('admin:updatePlayerList', [JSON.stringify(list)]);
}

async function sendBanList(admin) {
    try {
        const bans = await query(`
            SELECT a.login, b.reason, b.admin_name, b.ban_time, b.expire_time 
            FROM bans b 
            JOIN accounts a ON b.account_id = a.id 
            ORDER BY b.ban_time DESC
        `);
        admin.call('admin:updateBanList', [JSON.stringify(bans)]);
    } catch (e) {
        console.error('[ADMIN PANEL] Error fetching ban list:', e);
    }
}

mp.events.add('admin:openPanel', (player) => {
    if (!checkAdmin(player, 1)) return;
    player.call('admin:showPanel');
});

mp.events.add('admin:panelReady', (player) => {
    if (!checkAdmin(player, 1)) return;
    sendPlayerList(player);
    sendBanList(player);
});

mp.events.add('admin:refreshPlayerList', (player) => {
    if (!checkAdmin(player, 1)) return;
    sendPlayerList(player);
});

// Поиск игроков (оффлайн + онлайн)
mp.events.add('admin:searchPlayers', async (player, query) => {
    if (!checkAdmin(player, 1)) return;
    try {
        const accounts = await query(
            'SELECT id as accountId, login, admin FROM accounts WHERE login LIKE ? LIMIT 20',
            [`%${query}%`]
        );
        const characters = await query(
            `SELECT c.id, c.first_name, c.last_name, c.account_id, c.banned_until, a.login, a.admin
             FROM characters c
             JOIN accounts a ON c.account_id = a.id
             WHERE c.first_name LIKE ? OR c.last_name LIKE ? OR c.id = ?
             LIMIT 20`,
            [`%${query}%`, `%${query}%`, isNaN(query) ? 0 : parseInt(query)]
        );

        const onlinePlayers = mp.players.toArray().filter(p => 
            p.loggedIn && p.charId && (
                (p.name && p.name.toLowerCase().includes(query.toLowerCase())) ||
                (p.accountId && p.accountId.toString() === query) ||
                (p.charId && p.charId.toString() === query)
            )
        );

        const accountMap = new Map();

        for (const acc of accounts) {
            accountMap.set(acc.accountId, {
                accountId: acc.accountId,
                login: acc.login,
                adminLevel: acc.admin,
                online: false,
                characters: []
            });
        }
        for (const ch of characters) {
            if (!accountMap.has(ch.account_id)) {
                accountMap.set(ch.account_id, {
                    accountId: ch.account_id,
                    login: ch.login,
                    adminLevel: ch.admin,
                    online: false,
                    characters: []
                });
            }
            accountMap.get(ch.account_id).characters.push({
                id: ch.id,
                first_name: ch.first_name,
                last_name: ch.last_name,
                banned_until: ch.banned_until,
                online: false
            });
        }

        for (const p of onlinePlayers) {
            if (!accountMap.has(p.accountId)) {
                accountMap.set(p.accountId, {
                    accountId: p.accountId,
                    login: p.login || 'неизвестно',
                    adminLevel: p.adminLevel || 0,
                    online: true,
                    characters: []
                });
            } else {
                accountMap.get(p.accountId).online = true;
            }
            const accEntry = accountMap.get(p.accountId);
            if (!accEntry.characters.some(c => c.id === p.charId)) {
                accEntry.characters.push({
                    id: p.charId,
                    first_name: p.name.split(' ')[0] || '',
                    last_name: p.name.split(' ')[1] || '',
                    banned_until: null,
                    online: true
                });
            }
        }

        const results = Array.from(accountMap.values());
        player.call('admin:updateSearchResults', [JSON.stringify(results)]);
    } catch (e) {
        console.error('[ADMIN PANEL] Search error:', e);
    }
});

function parseTimeString(timeStr) {
    if (!timeStr || timeStr === 'perm' || timeStr === '0') return null;
    const match = timeStr.match(/^(\d+)([mhd])$/);
    if (!match) return null;
    const value = parseInt(match[1]);
    const unit = match[2];
    const now = new Date();
    switch (unit) {
        case 'm': now.setMinutes(now.getMinutes() + value); break;
        case 'h': now.setHours(now.getHours() + value); break;
        case 'd': now.setDate(now.getDate() + value); break;
        default: return null;
    }
    return now;
}

mp.events.add('admin:action', async (player, dataJson) => {
    if (!checkAdmin(player, 1)) return;

    let data;
    try {
        data = JSON.parse(dataJson);
    } catch (e) {
        console.error('[ADMIN ACTION] Invalid JSON:', dataJson);
        player.outputChatBox('!{#FF0000}Ошибка формата данных.');
        return;
    }

    const charId = parseInt(data.charId);
    if (isNaN(charId)) {
        player.outputChatBox('!{#FF0000}Ошибка: некорректный ID персонажа.');
        return;
    }

    let target = mp.players.toArray().find(p => p.charId === charId);
    let accountId = null;

    if (target) {
        accountId = target.accountId;
    } else {
        try {
            const rows = await query('SELECT account_id FROM characters WHERE id = ?', [charId]);
            if (rows.length > 0) {
                accountId = rows[0].account_id;
            } else {
                player.outputChatBox('!{#FF0000}Персонаж не найден в базе данных.');
                return;
            }
        } catch (e) {
            console.error('[ADMIN ACTION] DB error:', e);
            player.outputChatBox('!{#FF0000}Ошибка базы данных.');
            return;
        }
    }

    switch (data.action) {
        case 'teleportTo':
            if (target) {
                player.position = target.position;
                player.outputChatBox(`!{#00FF00}Телепортирован к ${target.name}.`);
            } else {
                player.outputChatBox('!{#FF0000}Игрок не в сети.');
            }
            break;

        case 'teleportHere':
            if (target) {
                target.position = player.position;
                target.outputChatBox(`!{#FFFF00}Вы телепортированы администратором ${player.name}.`);
                player.outputChatBox(`!{#00FF00}Игрок ${target.name} телепортирован к вам.`);
            } else {
                player.outputChatBox('!{#FF0000}Игрок не в сети.');
            }
            break;

        case 'kick':
            if (target) {
                const reason = data.reason || 'Не указана';
                target.kick(`Кикнут администратором ${player.name}. Причина: ${reason}`);
                mp.players.broadcast(`!{#FFFF00}Админ ${player.name} кикнул ${target.name}. Причина: ${reason}`);
            } else {
                player.outputChatBox('!{#FF0000}Игрок не в сети.');
            }
            break;

        case 'mute':
            if (!target) {
                player.outputChatBox('!{#FF0000}Игрок не в сети (мут возможен только онлайн).');
                return;
            }
            const reasonMute = data.reason || '';
            const expireTimeMute = parseTimeString(data.time);
            if (expireTimeMute === null) {
                target.muteExpire = null;
                target.outputChatBox(`!{#FF0000}Вы замучены администратором ${player.name} навсегда.${reasonMute ? ' Причина: ' + reasonMute : ''}`);
            } else {
                target.muteExpire = expireTimeMute.getTime();
                target.outputChatBox(`!{#FF0000}Вы замучены администратором ${player.name} до ${expireTimeMute.toLocaleString()}.${reasonMute ? ' Причина: ' + reasonMute : ''}`);
            }
            player.outputChatBox(`!{#00FF00}Мут применён.`);
            break;

        case 'freeze':
            if (target) {
                frozenPlayers.set(target.accountId, true);
                target.freeze(true);
                target.setControlEnabled(0, false);
                target.outputChatBox(`!{#FFFF00}Вы заморожены администратором ${player.name}.`);
                player.outputChatBox(`!{#00FF00}Игрок заморожен.`);
            } else {
                player.outputChatBox('!{#FF0000}Игрок не в сети.');
            }
            break;

        case 'unfreeze':
            if (target) {
                frozenPlayers.delete(target.accountId);
                target.freeze(false);
                target.setControlEnabled(0, true);
                target.outputChatBox(`!{#FFFF00}Вы разморожены администратором ${player.name}.`);
                player.outputChatBox(`!{#00FF00}Игрок разморожен.`);
            } else {
                player.outputChatBox('!{#FF0000}Игрок не в сети.');
            }
            break;

        case 'setHealth':
            if (target) {
                const health = parseInt(data.health);
                if (health >= 0 && health <= 100) {
                    target.health = health;
                    target.outputChatBox(`!{#FFFF00}Ваше здоровье установлено администратором ${player.name} на ${health}.`);
                    player.outputChatBox(`!{#00FF00}Здоровье установлено.`);
                }
            } else {
                player.outputChatBox('!{#FF0000}Игрок не в сети.');
            }
            break;

        case 'giveMoney':
            {
                const giveAmount = parseInt(data.amount);
                if (isNaN(giveAmount) || giveAmount <= 0) return player.outputChatBox('!{#FF0000}Некорректная сумма.');
                if (!target) {
                    await query('UPDATE characters SET cash = cash + ? WHERE id = ?', [giveAmount, charId]);
                    player.outputChatBox(`!{#00FF00}Выдано ${giveAmount}$ персонажу ${charId}.`);
                } else {
                    target.cash = (target.cash || 0) + giveAmount;
                    await query('UPDATE characters SET cash = cash + ? WHERE id = ?', [giveAmount, target.charId]);
                    target.outputChatBox(`!{#00FF00}Администратор выдал вам ${giveAmount}$.`);
                    player.outputChatBox(`!{#00FF00}Выдано ${giveAmount}$ игроку ${target.name}.`);
                    updatePlayerCash(target, target.cash);
                }
            }
            break;

        case 'takeMoney':
            {
                const takeAmount = parseInt(data.amount);
                if (isNaN(takeAmount) || takeAmount <= 0) return player.outputChatBox('!{#FF0000}Некорректная сумма.');
                if (!target) {
                    const char = await query('SELECT cash FROM characters WHERE id = ?', [charId]);
                    if (char[0].cash < takeAmount) return player.outputChatBox('!{#FF0000}У игрока недостаточно средств.');
                    await query('UPDATE characters SET cash = cash - ? WHERE id = ?', [takeAmount, charId]);
                    player.outputChatBox(`!{#00FF00}Забрано ${takeAmount}$ у персонажа ${charId}.`);
                } else {
                    if ((target.cash || 0) < takeAmount) return player.outputChatBox('!{#FF0000}У игрока недостаточно наличных.');
                    target.cash -= takeAmount;
                    await query('UPDATE characters SET cash = cash - ? WHERE id = ?', [takeAmount, target.charId]);
                    target.outputChatBox(`!{#FF0000}Администратор забрал у вас ${takeAmount}$.`);
                    player.outputChatBox(`!{#00FF00}Забрано ${takeAmount}$ у игрока ${target.name}.`);
                    updatePlayerCash(target, target.cash);
                }
            }
            break;

        case 'giveBank':
            {
                const giveAmount = parseInt(data.amount);
                if (isNaN(giveAmount) || giveAmount <= 0) return player.outputChatBox('!{#FF0000}Некорректная сумма.');
                const account = await query('SELECT id, balance FROM bank_accounts WHERE character_id = ?', [charId]);
                if (!account.length) return player.outputChatBox('!{#FF0000}У игрока нет банковского счёта.');
                const newBalance = account[0].balance + giveAmount;
                await query('UPDATE bank_accounts SET balance = ? WHERE id = ?', [newBalance, account[0].id]);
                if (target) {
                    target.bank = newBalance;
                    updatePlayerBank(target, newBalance);
                    target.outputChatBox(`!{#00FF00}Администратор выдал вам ${giveAmount}$ на счёт.`);
                }
                player.outputChatBox(`!{#00FF00}Выдано ${giveAmount}$ на счёт игрока ${target ? target.name : charId}.`);
            }
            break;

        case 'takeBank':
            {
                const takeAmount = parseInt(data.amount);
                if (isNaN(takeAmount) || takeAmount <= 0) return player.outputChatBox('!{#FF0000}Некорректная сумма.');
                const account = await query('SELECT id, balance FROM bank_accounts WHERE character_id = ?', [charId]);
                if (!account.length) return player.outputChatBox('!{#FF0000}У игрока нет банковского счёта.');
                if (account[0].balance < takeAmount) return player.outputChatBox('!{#FF0000}Недостаточно средств на счёте.');
                const newBalance = account[0].balance - takeAmount;
                await query('UPDATE bank_accounts SET balance = ? WHERE id = ?', [newBalance, account[0].id]);
                if (target) {
                    target.bank = newBalance;
                    updatePlayerBank(target, newBalance);
                    target.outputChatBox(`!{#FF0000}Администратор забрал ${takeAmount}$ с вашего счёта.`);
                }
                player.outputChatBox(`!{#00FF00}Забрано ${takeAmount}$ со счёта игрока ${target ? target.name : charId}.`);
            }
            break;

        case 'ban':
            try {
                const reason = data.reason || 'Не указана';
                const expireTime = parseTimeString(data.time);
                await query('UPDATE characters SET banned_until = ? WHERE id = ?', [expireTime, charId]);
                if (target) {
                    target.kick(`Персонаж забанен. Причина: ${reason}${expireTime ? ' до ' + expireTime.toLocaleString() : ' навсегда'}`);
                }
                player.outputChatBox(`!{#00FF00}Персонаж ${charId} забанен.`);
            } catch (e) {
                console.error(e);
                player.outputChatBox('!{#FF0000}Ошибка бана.');
            }
            break;

        case 'hardban':
            try {
                const reason = data.reason || 'Не указана';
                const expireTime = parseTimeString(data.time);
                await query(
                    'INSERT INTO bans (account_id, reason, admin_name, expire_time) VALUES (?, ?, ?, ?)',
                    [accountId, reason, player.name, expireTime]
                );
                if (target) {
                    target.kick(`Аккаунт заблокирован. Причина: ${reason}${expireTime ? ' до ' + expireTime.toLocaleString() : ' навсегда'}`);
                }
                player.outputChatBox(`!{#00FF00}Аккаунт ${accountId} заблокирован.`);
            } catch (e) {
                console.error(e);
                player.outputChatBox('!{#FF0000}Ошибка хардбана.');
            }
            break;

        case 'setAdmin':
            try {
                const level = parseInt(data.level);
                if (level < 0 || level > 3) return;
                await query('UPDATE accounts SET admin = ? WHERE id = ?', [level, accountId]);
                if (target) target.adminLevel = level;
                player.outputChatBox(`!{#00FF00}Уровень админа для аккаунта ${accountId} установлен: ${level}.`);
            } catch (e) {
                console.error(e);
                player.outputChatBox('!{#FF0000}Ошибка установки админки.');
            }
            break;

        default:
            player.outputChatBox(`!{#FF0000}Неизвестное действие: ${data.action}`);
    }

    sendPlayerList(player);
});

// Проверка мута при отправке сообщения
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

console.log('[ADMIN PANEL] Загружена с поддержкой банковских операций');