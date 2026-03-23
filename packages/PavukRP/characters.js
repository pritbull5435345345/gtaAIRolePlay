// packages/PavukRP/characters.js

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

// Подключаем функции для обновления HUD
const { updatePlayerCash, updatePlayerBank } = require('./hud');

const maleModel = mp.joaat('mp_m_freemode_01');
const femaleModel = mp.joaat('mp_f_freemode_01');

// ============================================
// ЗАПРОС СПИСКА ПЕРСОНАЖЕЙ
// ============================================
mp.events.add('characters:request', async (player) => {
    if (!player.loggedIn || !player.accountId) return;
    try {
        const chars = await query(
            'SELECT id, first_name, last_name, age, gender FROM characters WHERE account_id = ?',
            [player.accountId]
        );
        player.call('showCharacters', [JSON.stringify(chars)]);
    } catch (e) {
        console.error('[CHARACTERS] characters:request error:', e);
    }
});

// ============================================
// СОЗДАНИЕ ПЕРСОНАЖА
// ============================================
mp.events.add('characters:create', async (player, firstName, lastName, age, gender) => {
    if (!player.loggedIn || !player.accountId) {
        return player.call('characters:result', [false, 'Ошибка авторизации']);
    }
    if (!firstName || !lastName || !age) {
        return player.call('characters:result', [false, 'Заполните все поля']);
    }
    if (firstName.length < 2 || firstName.length > 32 || lastName.length < 2 || lastName.length > 32) {
        return player.call('characters:result', [false, 'Имя и фамилия должны быть от 2 до 32 символов']);
    }
    const ageNum = parseInt(age);
    if (isNaN(ageNum) || ageNum < 1 || ageNum > 100) {
        return player.call('characters:result', [false, 'Возраст должен быть от 1 до 100']);
    }

    try {
        const existing = await query(
            'SELECT id FROM characters WHERE first_name = ? AND last_name = ?',
            [firstName, lastName]
        );
        if (existing.length > 0) {
            return player.call('characters:result', [false, 'Персонаж с таким именем и фамилией уже существует']);
        }

        await query(
            'INSERT INTO characters (account_id, first_name, last_name, age, gender, cash, bank) VALUES (?, ?, ?, ?, ?, 5000, 0)',
            [player.accountId, firstName, lastName, ageNum, gender]
        );
        console.log(`[CHARACTERS] Создан персонаж ${firstName} ${lastName} для аккаунта ${player.accountId}`);
        player.call('characters:result', [true, 'Персонаж создан']);

        const chars = await query(
            'SELECT id, first_name, last_name, age, gender FROM characters WHERE account_id = ?',
            [player.accountId]
        );
        player.call('showCharacters', [JSON.stringify(chars)]);
    } catch (e) {
        console.error('[CHARACTERS] characters:create error:', e);
        player.call('characters:result', [false, 'Ошибка при создании персонажа']);
    }
});

// ============================================
// ВЫБОР ПЕРСОНАЖА (с обновлением HUD)
// ============================================
mp.events.add('characters:select', async (player, charId) => {
    if (!player.loggedIn || !player.accountId) return;
    try {
        const chars = await query(
            `SELECT id, first_name, last_name, age, gender,
                    position_x, position_y, position_z, dimension,
                    health, armour, cash, bank, donat, banned_until
             FROM characters
             WHERE id = ? AND account_id = ?`,
            [charId, player.accountId]
        );
        if (chars.length === 0) {
            return player.call('characters:result', [false, 'Персонаж не найден']);
        }
        const char = chars[0];

        if (char.banned_until && new Date(char.banned_until) > new Date()) {
            return player.call('characters:result', [false, 'Этот персонаж забанен.']);
        }

        if (char.gender === 0) {
            player.model = maleModel;
        } else {
            player.model = femaleModel;
        }

        player.charId = char.id;
        player.name = `${char.first_name} ${char.last_name}`;
        player.health = char.health;
        player.armour = char.armour;
        player.cash = char.cash;
        player.bank = char.bank;

        // Обновляем HUD сразу после загрузки персонажа
        updatePlayerCash(player, player.cash);
        updatePlayerBank(player, player.bank);

        if (char.position_x === 0 && char.position_y === 0 && char.position_z === 0) {
            player.position = new mp.Vector3(-425.41, 1123.52, 325.90);
        } else {
            player.position = new mp.Vector3(char.position_x, char.position_y, char.position_z);
        }
        player.dimension = char.dimension;

        await query('UPDATE characters SET last_login = NOW() WHERE id = ?', [char.id]);

        player.outputChatBox(`!{#00FF00}Добро пожаловать, ${player.name}!`);
        console.log(`[CHARACTERS] Игрок ${player.name} выбрал персонажа ID ${char.id}, cash=${player.cash}, bank=${player.bank}`);
    } catch (e) {
        console.error('[CHARACTERS] characters:select error:', e);
        player.call('characters:result', [false, 'Ошибка при выборе персонажа']);
    }
});

// ============================================
// СОХРАНЕНИЕ ПРИ ВЫХОДЕ
// ============================================
mp.events.add('playerQuit', async (player) => {
    if (player.charId) {
        try {
            await query(
                `UPDATE characters SET
                    position_x = ?, position_y = ?, position_z = ?,
                    dimension = ?, health = ?, armour = ?, cash = ?, bank = ?
                 WHERE id = ?`,
                [
                    player.position.x,
                    player.position.y,
                    player.position.z,
                    player.dimension,
                    player.health,
                    player.armour,
                    player.cash || 0,
                    player.bank || 0,
                    player.charId
                ]
            );
            console.log(`[CHARACTERS] Сохранён персонаж ${player.name} (ID ${player.charId})`);
        } catch (e) {
            console.error('[CHARACTERS] Ошибка сохранения при выходе:', e);
        }
    }
});

// ============================================
// АВТОСОХРАНЕНИЕ КАЖДЫЕ 30 СЕКУНД
// ============================================
function saveAllCharacters() {
    mp.players.forEach(async (player) => {
        if (!player.loggedIn || !player.charId) return;
        try {
            await query(
                `UPDATE characters SET
                    position_x = ?, position_y = ?, position_z = ?,
                    dimension = ?, health = ?, armour = ?, cash = ?, bank = ?
                 WHERE id = ?`,
                [
                    player.position.x,
                    player.position.y,
                    player.position.z,
                    player.dimension,
                    player.health,
                    player.armour,
                    player.cash || 0,
                    player.bank || 0,
                    player.charId
                ]
            );
        } catch (e) {
            console.error(`[CHARACTERS] Ошибка автосохранения для ${player.name}:`, e);
        }
    });
}

setInterval(saveAllCharacters, 30000);
console.log('[CHARACTERS] Автосохранение (30 сек) включено');

console.log('[CHARACTERS] Система персонажей загружена');