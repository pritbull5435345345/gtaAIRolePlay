// packages/PavukRP/commands/commands.js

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

// Импорт функций для обновления HUD
const { updatePlayerCash, updatePlayerBank } = require('../hud');

function isAdmin(player, level = 1) {
    return player.loggedIn && player.adminLevel >= level;
}

// ============================================
// КОМАНДЫ
// ============================================

// ------------------------------------------------------------
// Команда /time [0-24] — изменение времени
// ------------------------------------------------------------
mp.events.addCommand('time', (player, time) => {
    if (!player.loggedIn) return player.outputChatBox("!{#FF0000}Вы не авторизованы.");
    if (typeof time == 'undefined') return player.outputChatBox("Правильное использование: /time [0-24]");
    if (time < 0 || time > 24) return player.outputChatBox("<SERVER> Временной диапазон 0-24!");
    mp.world.time.hour = parseInt(time);
    player.notify('~g~Вы изменили время!');
    mp.players.broadcast(`${player.name} изменил время игры!`);
    console.log(`<LOG> ${player.name} изменил время игры!`);
});

// ------------------------------------------------------------
// Команда /setw [weather] — изменение погоды
// ------------------------------------------------------------
mp.events.addCommand('setw', (player, _, weather) => {
    if (!player.loggedIn) return player.outputChatBox("!{#FF0000}Вы не авторизованы.");
    if (weather == undefined) return player.outputChatBox('/setw [weather]');
    mp.world.weather = weather;
    mp.players.broadcast(`${player.name} изменил погоду в игре!`);
    console.log(`<LOG> ${player.name} изменил погоду в игре!`);
});

// ------------------------------------------------------------
// Команда /pos — показать координаты
// ------------------------------------------------------------
mp.events.addCommand('pos', (player) => {
    if (!player.loggedIn) return player.outputChatBox("!{#FF0000}Вы не авторизованы.");
    player.outputChatBox(`${player.position}`);
});

// ------------------------------------------------------------
// Команда /kill — суицид
// ------------------------------------------------------------
mp.events.addCommand('kill', (player) => {
    if (!player.loggedIn) return player.outputChatBox("!{#FF0000}Вы не авторизованы.");
    player.health = 0;
});

// ------------------------------------------------------------
// Команда /hp — восстановление здоровья
// ------------------------------------------------------------
mp.events.addCommand('hp', (player) => {
    if (!player.loggedIn) return player.outputChatBox("!{#FF0000}Вы не авторизованы.");
    player.health = 100;
});

// ------------------------------------------------------------
// Команда /armor — выдача бронежилета
// ------------------------------------------------------------
mp.events.addCommand('armor', (player) => {
    if (!player.loggedIn) return player.outputChatBox("!{#FF0000}Вы не авторизованы.");
    player.armour = 100;
});

// ------------------------------------------------------------
// Команда /veh — спавн машины (для админов)
// ------------------------------------------------------------
mp.events.addCommand('veh', (player, _, id, veh, color1 = 0, color2 = 0) => {
    if (!player.loggedIn) return player.outputChatBox("!{#FF0000}Вы не авторизованы.");
    if (!isAdmin(player, 1)) {
        return player.outputChatBox("!{#FF0000}У вас нет прав на использование этой команды.");
    }

    let target;
    if (!id || id == 0) {
        target = player;
    } else {
        target = mp.players.at(parseInt(id));
        if (!target) {
            return player.outputChatBox(`!{#FF0000}Игрок с ID ${id} не найден.`);
        }
    }

    if (!veh) {
        return player.outputChatBox("Использование: /veh [id] [модель] [цвет1] [цвет2] (id можно пропустить для себя)");
    }

    const pos = target.position;
    const vehicle = mp.vehicles.new(mp.joaat(veh), new mp.Vector3(pos.x + 2, pos.y, pos.z), {
        color: [parseInt(color1), parseInt(color2)],
        numberPlate: "AI RP",
    });

    vehicle.setMod(53, 2);

    setTimeout(() => {
        target.putIntoVehicle(vehicle, 0);
    }, 150);

    player.outputChatBox(`!{#00FF00}Машина ${veh} заспавнена для ${target.name}.`);
});

// ------------------------------------------------------------
// Команда /car — быстрый спавн машины для себя (для админов)
// ------------------------------------------------------------
mp.events.addCommand('car', (player, _, model) => {
    if (!player.loggedIn) return player.outputChatBox("!{#FF0000}Вы не авторизованы.");
    if (!isAdmin(player, 1)) {
        return player.outputChatBox("!{#FF0000}У вас нет прав на использование этой команды.");
    }
    if (!model) {
        return player.outputChatBox("Использование: /car [модель]");
    }

    const pos = player.position;
    const vehicle = mp.vehicles.new(mp.joaat(model), new mp.Vector3(pos.x + 2, pos.y, pos.z), {
        numberPlate: "AI RP",
    });

    if (!vehicle) {
        return player.outputChatBox(`!{#FF0000}Не удалось создать машину. Проверьте название модели.`);
    }

    setTimeout(() => {
        player.putIntoVehicle(vehicle, 0);
    }, 150);

    player.outputChatBox(`!{#00FF00}Машина ${model} готова.`);
});

// ------------------------------------------------------------
// Команда /gl — глобальное сообщение (зелёный)
// ------------------------------------------------------------
mp.events.addCommand('gl', (player, fullText, args) => {
    if (!player.loggedIn) return player.outputChatBox("!{#FF0000}Вы не авторизованы.");
    mp.players.forEach(p => {
        if (p.loggedIn) {
            p.outputChatBox(`!{#00FFAA}[GLOBAL] ${player.name}: ${args}`);
        }
    });
});

// ------------------------------------------------------------
// Команда /me [id] [действие] — отыгрыш действия
// ------------------------------------------------------------
mp.events.addCommand('me', (player, _, ...args) => {
    if (!player.loggedIn) return player.outputChatBox("!{#FF0000}Вы не авторизованы.");
    if (args.length === 0) return player.outputChatBox("Использование: /me [действие]  или  /me [id] [действие]");

    let target = null;
    let action = '';
    if (args.length > 1 && !isNaN(parseInt(args[0]))) {
        const targetId = parseInt(args[0]);
        target = mp.players.at(targetId);
        if (target && target.loggedIn) {
            action = args.slice(1).join(' ');
        } else {
            action = args.join(' ');
        }
    } else {
        action = args.join(' ');
    }
    if (!action) return player.outputChatBox("Использование: /me [действие]  или  /me [id] [дейction]");

    const message = target
        ? `!{#ADD8E6}${player.name} ${action} в сторону ${target.name}`
        : `!{#ADD8E6}${player.name} ${action}`;

    mp.players.forEachInRange(player.position, 20, p => { if (p.loggedIn) p.outputChatBox(message); });
});

// ------------------------------------------------------------
// Команда /do [id] [описание] — описание окружения/состояния
// ------------------------------------------------------------
mp.events.addCommand('do', (player, _, ...args) => {
    if (!player.loggedIn) return player.outputChatBox("!{#FF0000}Вы не авторизованы.");
    if (args.length === 0) return player.outputChatBox("Использование: /do [описание]  или  /do [id] [описание]");

    let target = null;
    let description = '';
    if (args.length > 1 && !isNaN(parseInt(args[0]))) {
        const targetId = parseInt(args[0]);
        target = mp.players.at(targetId);
        if (target && target.loggedIn) {
            description = args.slice(1).join(' ');
        } else {
            description = args.join(' ');
        }
    } else {
        description = args.join(' ');
    }
    if (!description) return player.outputChatBox("Использование: /do [описание]  или  /do [id] [описание]");

    const message = target
        ? `!{#FFD700}${description} (${player.name} → ${target.name})`
        : `!{#FFD700}${description} (${player.name})`;

    mp.players.forEachInRange(player.position, 20, p => { if (p.loggedIn) p.outputChatBox(message); });
});

// ------------------------------------------------------------
// Команда /try — случайный успех/неудача (цветной результат)
// ------------------------------------------------------------
mp.events.addCommand('try', (player, _, ...args) => {
    if (!player.loggedIn) return player.outputChatBox("!{#FF0000}Вы не авторизованы.");
    const action = args.join(' ');
    if (!action) {
        return player.outputChatBox("Использование: /try [действие]");
    }

    const success = Math.random() < 0.5;
    const result = success ? "удачно" : "неудачно";
    const resultColor = success ? "!{#00FF00}" : "!{#FF0000}";
    const message = `!{#FFA07A}${player.name} ${action} → ${resultColor}${result}`;

    mp.players.forEachInRange(player.position, 20, p => { if (p.loggedIn) p.outputChatBox(message); });
});

// ------------------------------------------------------------
// Команда /shout [текст] — крик (радиус 50)
// ------------------------------------------------------------
mp.events.addCommand('shout', (player, _, ...args) => {
    if (!player.loggedIn) return player.outputChatBox("!{#FF0000}Вы не авторизованы.");
    const text = args.join(' ');
    if (!text) return player.outputChatBox("Использование: /shout [текст]");

    const formatted = `!{#FFA500}${player.name} кричит: "${text.toUpperCase()}!"`;
    mp.players.forEachInRange(player.position, 50, p => { if (p.loggedIn) p.outputChatBox(formatted); });
});

// ------------------------------------------------------------
// Команда /low [текст] — шёпот (радиус 5)
// ------------------------------------------------------------
mp.events.addCommand('low', (player, _, ...args) => {
    if (!player.loggedIn) return player.outputChatBox("!{#FF0000}Вы не авторизованы.");
    const text = args.join(' ');
    if (!text) return player.outputChatBox("Использование: /low [текст]");

    const formatted = `!{#C0C0C0}${player.name} шепчет: "${text}"`;
    mp.players.forEachInRange(player.position, 5, p => { if (p.loggedIn) p.outputChatBox(formatted); });
});

// ------------------------------------------------------------
// Команда /b [текст] — OOC чат (радиус 30)
// ------------------------------------------------------------
mp.events.addCommand('b', (player, _, ...args) => {
    if (!player.loggedIn) return player.outputChatBox("!{#FF0000}Вы не авторизованы.");
    const text = args.join(' ');
    if (!text) return player.outputChatBox("Использование: /b [текст]");

    const formatted = `!{#B0C4DE}(( ${player.name} (ID: ${player.id + 1}): ${text} ))`;
    mp.players.forEachInRange(player.position, 30, p => { if (p.loggedIn) p.outputChatBox(formatted); });
});

// ------------------------------------------------------------
// Команда /w [ID] [текст] — личное сообщение
// ------------------------------------------------------------
mp.events.addCommand('w', (player, _, id, ...textArr) => {
    if (!player.loggedIn) return player.outputChatBox("!{#FF0000}Вы не авторизованы.");
    if (!id || textArr.length === 0) return player.outputChatBox("Использование: /w [ID] [текст]");

    const targetId = parseInt(id) - 1;
    const target = mp.players.at(targetId);
    if (!target || !target.loggedIn) return player.outputChatBox(`!{#FF0000}Игрок с ID ${id} не найден.`);

    const text = textArr.join(' ');
    const message = `!{#FF69B4}[PM] ${player.name} (${player.id + 1}) -> ${target.name} (${target.id + 1}): ${text}`;
    player.outputChatBox(message);
    target.outputChatBox(message);
});

// ------------------------------------------------------------
// Команда /clear — очистка своего чата
// ------------------------------------------------------------
mp.events.addCommand('clear', (player) => {
    if (!player.loggedIn) return player.outputChatBox("!{#FF0000}Вы не авторизованы.");
    for (let i = 0; i < 50; i++) {
        player.outputChatBox(" ");
    }
    player.outputChatBox("!{#00FF00}Ваш чат очищен.");
});

// ------------------------------------------------------------
// Команда /clearall — очистка чата у всех игроков (для админов)
// ------------------------------------------------------------
mp.events.addCommand('clearall', (player) => {
    if (!player.loggedIn) return player.outputChatBox("!{#FF0000}Вы не авторизованы.");
    if (!isAdmin(player, 1)) return player.outputChatBox("!{#FF0000}Недостаточно прав.");

    mp.players.forEach(p => {
        if (p.loggedIn) {
            for (let i = 0; i < 50; i++) {
                p.outputChatBox(" ");
            }
            p.outputChatBox(`!{#FFFF00}Чат был очищен администратором ${player.name}.`);
        }
    });
    player.outputChatBox("!{#00FF00}Чат всех игроков очищен.");
});

// ------------------------------------------------------------
// Команда /myid — показать статический ID персонажа
// ------------------------------------------------------------
mp.events.addCommand('myid', (player) => {
    if (!player.loggedIn || !player.charId) return player.outputChatBox("!{#FF0000}Вы не авторизованы или не выбрали персонажа.");
    player.outputChatBox(`!{#00FF00}Ваш статический ID персонажа: ${player.charId}`);
    player.outputChatBox(`!{#00FF00}Ваш динамический ID: ${player.id + 1}`);
});

// ------------------------------------------------------------
// Команда /cid [динамический ID] — показать статический ID другого игрока
// ------------------------------------------------------------
mp.events.addCommand('cid', (player, _, dynId) => {
    if (!player.loggedIn) return player.outputChatBox("!{#FF0000}Вы не авторизованы.");
    if (!dynId) return player.outputChatBox("Использование: /cid [динамический ID]");
    const targetId = parseInt(dynId) - 1;
    const target = mp.players.at(targetId);
    if (!target) return player.outputChatBox(`!{#FF0000}Игрок с динамическим ID ${dynId} не найден.`);
    if (!target.charId) return player.outputChatBox(`!{#FF0000}У игрока нет статического ID (не выбран персонаж).`);
    player.outputChatBox(`!{#00FF00}Статический ID игрока ${target.name}: ${target.charId}`);
});

// ------------------------------------------------------------
// АДМИНИСТРАТИВНЫЕ КОМАНДЫ (справка)
// ------------------------------------------------------------
mp.events.addCommand('admin', (player) => {
    if (!isAdmin(player, 1)) return player.outputChatBox("!{#FF0000}Недостаточно прав.");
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
        "/admin — эта справка"
    ];
    player.outputChatBox("!{#00FFFF}=== Административные команды ===");
    commands.forEach(cmd => player.outputChatBox(cmd));
    player.outputChatBox("!{#00FFFF}================================");
});

// ------------------------------------------------------------
// ЭКОНОМИЧЕСКИЕ КОМАНДЫ
// ------------------------------------------------------------
mp.events.addCommand('money', async (player) => {
    if (!player.loggedIn) return player.outputChatBox("!{#FF0000}Вы не авторизованы.");
    const result = await query('SELECT cash, bank FROM characters WHERE id = ?', [player.charId]);
    if (result.length) {
        player.outputChatBox(`!{#00FF00}Наличные: ${result[0].cash}$ | Банк: ${result[0].bank}$`);
        updatePlayerCash(player, result[0].cash);
        updatePlayerBank(player, result[0].bank);
    } else {
        player.outputChatBox(`!{#00FF00}Наличные: ${player.cash || 0}$ | Банк: ${player.bank || 0}$`);
    }
});

mp.events.addCommand('givecash', async (player, _, id, amountStr) => {
    if (!player.loggedIn) return player.outputChatBox("!{#FF0000}Вы не авторизованы.");
    const targetId = parseInt(id) - 1;
    const target = mp.players.at(targetId);
    if (!target || !target.loggedIn) return player.outputChatBox(`!{#FF0000}Игрок с ID ${id} не найден.`);
    const amount = parseInt(amountStr);
    if (isNaN(amount) || amount <= 0) return player.outputChatBox("!{#FF0000}Некорректная сумма.");
    const char = await query('SELECT cash FROM characters WHERE id = ?', [player.charId]);
    if (char[0].cash < amount) return player.outputChatBox("!{#FF0000}Недостаточно наличных.");
    await query('UPDATE characters SET cash = cash - ? WHERE id = ?', [amount, player.charId]);
    await query('UPDATE characters SET cash = cash + ? WHERE id = ?', [amount, target.charId]);
    updatePlayerCash(player, char[0].cash - amount);
    const targetCash = await query('SELECT cash FROM characters WHERE id = ?', [target.charId]);
    updatePlayerCash(target, targetCash[0].cash);
    player.outputChatBox(`!{#00FF00}Вы передали ${amount}$ игроку ${target.name}.`);
    target.outputChatBox(`!{#00FF00}Вы получили ${amount}$ от ${player.name}.`);
});

mp.events.addCommand('transfer', async (player, _, id, amountStr) => {
    if (!player.loggedIn) return player.outputChatBox("!{#FF0000}Вы не авторизованы.");
    const targetId = parseInt(id) - 1;
    const target = mp.players.at(targetId);
    if (!target || !target.loggedIn) return player.outputChatBox(`!{#FF0000}Игрок с ID ${id} не найден.`);
    const amount = parseInt(amountStr);
    if (isNaN(amount) || amount <= 0) return player.outputChatBox("!{#FF0000}Некорректная сумма.");
    const char = await query('SELECT bank FROM characters WHERE id = ?', [player.charId]);
    if (char[0].bank < amount) return player.outputChatBox("!{#FF0000}Недостаточно средств на счету.");
    await query('UPDATE characters SET bank = bank - ? WHERE id = ?', [amount, player.charId]);
    await query('UPDATE characters SET bank = bank + ? WHERE id = ?', [amount, target.charId]);
    updatePlayerBank(player, char[0].bank - amount);
    const targetBank = await query('SELECT bank FROM characters WHERE id = ?', [target.charId]);
    updatePlayerBank(target, targetBank[0].bank);
    player.outputChatBox(`!{#00FF00}Вы перевели ${amount}$ на счёт игрока ${target.name}.`);
    target.outputChatBox(`!{#00FF00}На ваш счёт поступило ${amount}$ от ${player.name}.`);
});

// ------------------------------------------------------------
// БАНКОВСКИЕ КОМАНДЫ
// ------------------------------------------------------------
mp.events.addCommand('bank', async (player) => {
    if (!player.loggedIn) return player.outputChatBox("!{#FF0000}Вы не авторизованы.");
    const account = await query('SELECT account_number, type, balance FROM bank_accounts WHERE character_id = ?', [player.charId]);
    if (!account.length) {
        player.outputChatBox("!{#FF0000}У вас нет банковского счёта. Откройте его в отделении банка.");
        return;
    }
    const acc = account[0];
    player.outputChatBox(`!{#00FF00}Счёт: ${acc.account_number} | Тип: ${acc.type} | Баланс: ${acc.balance}$`);
});

mp.events.addCommand('deposit', async (player, _, amountStr) => {
    if (!player.loggedIn) return player.outputChatBox("!{#FF0000}Вы не авторизованы.");
    const amount = parseInt(amountStr);
    if (isNaN(amount) || amount <= 0) return player.outputChatBox("!{#FF0000}Некорректная сумма.");
    const cash = player.cash || 0;
    if (cash < amount) return player.outputChatBox("!{#FF0000}Недостаточно наличных.");
    const account = await query('SELECT id, balance FROM bank_accounts WHERE character_id = ?', [player.charId]);
    if (!account.length) return player.outputChatBox("!{#FF0000}У вас нет банковского счёта. Откройте его в отделении банка.");
    const newCash = cash - amount;
    const newBalance = account[0].balance + amount;
    await query('UPDATE characters SET cash = ? WHERE id = ?', [newCash, player.charId]);
    await query('UPDATE bank_accounts SET balance = ? WHERE id = ?', [newBalance, account[0].id]);
    player.cash = newCash;
    updatePlayerCash(player, newCash);
    updatePlayerBank(player, newBalance);
    player.outputChatBox(`!{#00FF00}Вы внесли ${amount}$ на счёт.`);
});

mp.events.addCommand('withdraw', async (player, _, amountStr) => {
    if (!player.loggedIn) return player.outputChatBox("!{#FF0000}Вы не авторизованы.");
    const amount = parseInt(amountStr);
    if (isNaN(amount) || amount <= 0) return player.outputChatBox("!{#FF0000}Некорректная сумма.");
    const account = await query('SELECT id, balance FROM bank_accounts WHERE character_id = ?', [player.charId]);
    if (!account.length) return player.outputChatBox("!{#FF0000}У вас нет банковского счёта.");
    if (account[0].balance < amount) return player.outputChatBox("!{#FF0000}Недостаточно средств на счёте.");
    const newCash = (player.cash || 0) + amount;
    const newBalance = account[0].balance - amount;
    await query('UPDATE characters SET cash = ? WHERE id = ?', [newCash, player.charId]);
    await query('UPDATE bank_accounts SET balance = ? WHERE id = ?', [newBalance, account[0].id]);
    player.cash = newCash;
    updatePlayerCash(player, newCash);
    updatePlayerBank(player, newBalance);
    player.outputChatBox(`!{#00FF00}Вы сняли ${amount}$ со счёта.`);
});

// ------------------------------------------------------------
// КОМАНДА /help (справка)
// ------------------------------------------------------------
mp.events.addCommand('help', (player) => {
    const commands = [
        "!{#FFD700}/login [логин] [пароль] — вход в аккаунт",
        "!{#FFD700}/register [логин] [пароль] — регистрация",
        "!{#FFD700}/time [0-24] — изменить время",
        "!{#FFD700}/setw [погода] — изменить погоду",
        "!{#FFD700}/pos — показать координаты",
        "!{#FFD700}/kill — суицид",
        "!{#FFD700}/hp — восстановить здоровье",
        "!{#FFD700}/armor — выдать бронежилет",
        "!{#FFD700}/veh [id] [модель] [цвет1] [цвет2] — спавн машины (админ)",
        "!{#FFD700}/car [модель] — быстрый спавн машины (админ)",
        "!{#FFD700}/gl [текст] — глобальное сообщение",
        "!{#FFD700}/me /ame [действие] — отыгрыш (20м)",
        "!{#FFD700}/do /ado [описание] — описание (20м)",
        "!{#FFD700}/try [действие] — случайный успех/неудача",
        "!{#FFD700}/shout /yell [текст] — крик (50м)",
        "!{#FFD700}/low /whisper [текст] — шёпот (5м)",
        "!{#FFD700}/b /ooc [текст] — OOC-чат (30м)",
        "!{#FFD700}/w /pm [ID] [текст] — личное сообщение",
        "!{#FFD700}/clear — очистить свой чат",
        "!{#FFD700}/clearall — очистить чат всем (админ 1+)",
        "!{#FFD700}/myid — показать свой статический ID",
        "!{#FFD700}/cid [динамический ID] — статический ID игрока",
        "!{#FFD700}/money — показать свои деньги",
        "!{#FFD700}/givecash [ID] [сумма] — передать наличные",
        "!{#FFD700}/transfer [ID] [сумма] — банковский перевод",
        "!{#FFD700}/bank — информация о банковском счёте",
        "!{#FFD700}/deposit [сумма] — внести наличные на счёт",
        "!{#FFD700}/withdraw [сумма] — снять наличные со счёта",
        "!{#FFD700}/admin — админ-команды",
        "!{#FFD700}/help — эта справка"
    ];

    player.outputChatBox("!{#00FFFF}=== Доступные команды ===");
    commands.forEach(cmd => player.outputChatBox(cmd));
    player.outputChatBox("!{#00FFFF}========================");
});

console.log('[SERVER] Команды загружены!');