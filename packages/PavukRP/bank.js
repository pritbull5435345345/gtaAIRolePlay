// packages/PavukRP/bank.js
const mysql = require('mysql');

const pool = mysql.createPool({
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'ai_rp',
    connectionLimit: 10
});

function query(sql, params = []) {
    return new Promise((resolve, reject) => {
        pool.query(sql, params, (err, result) => {
            if (err) reject(err);
            else resolve(result);
        });
    });
}

const { updatePlayerCash, updatePlayerBank } = require('./hud');

// ---------- Координаты банков ----------
const bankBranches = [
    { id: 1, name: "Fleeca Bank - Vinewood", x: 303.72, y: -826.97, z: 29.40 },
    { id: 2, name: "Fleeca Bank - Rockford Hills", x: 133.75, y: -1278.81, z: 29.27 },
    { id: 3, name: "Fleeca Bank - Hawick", x: 373.82, y: -249.50, z: 51.01 },
    { id: 4, name: "Fleeca Bank - Pillbox Hill", x: -97.60, y: -829.81, z: 37.04 },
    { id: 5, name: "Pacific Standard Bank", x: -116.28, y: -632.84, z: 36.28 },
    { id: 6, name: "Maze Bank", x: -71.63, y: -821.59, z: 36.15 },
    { id: 7, name: "Paleto Bay Bank", x: -121.31, y: 6304.77, z: 31.05 },
    { id: 8, name: "Maze Bank - Downtown", x: 369.89, y: -271.055, z: 53.951 }
];

const bankColshapes = [];

// ---------- Координаты банкоматов ----------
const atmPositions = [
    { x: 618.23, y: -1250.82, z: 28.51 },
    { x: 381.19, y: -1762.84, z: 29.30 },
    { x: 1149.34, y: -1521.11, z: 34.58 },
    { x: 1966.36, y: 3749.86, z: 32.48 },
    { x: 118.95, y: 6621.12, z: 31.96 },
    { x: -1282.56, y: -383.59, z: 35.55 },
    { x: 440.03, y: -984.69, z: 30.69 },
    { x: -320.71, y: -1075.24, z: 27.12 },
    { x: 71.98, y: -1398.57, z: 29.37 },
    { x: 122.28, y: -1300.99, z: 29.27 }
];

const atmColshapes = [];

function createBankBranches() {
    // очистка старых
    bankColshapes.forEach(cs => { if (cs.destroy) cs.destroy(); });
    bankColshapes.length = 0;
    for (const branch of bankBranches) {
        // блэп
        mp.blips.new(108, new mp.Vector3(branch.x, branch.y, branch.z), {
            name: branch.name,
            color: 2,
            shortRange: true,
            scale: 0.8
        });
        // коллайдер
        const colshape = mp.colshapes.newSphere(branch.x, branch.y, branch.z, 2.0, 0);
        colshape.bankId = branch.id;
        colshape.bankName = branch.name;
        bankColshapes.push(colshape);
    }
    console.log(`[BANK] Создано ${bankColshapes.length} отделений банка`);
}

function createATMs() {
    atmColshapes.forEach(cs => { if (cs.destroy) cs.destroy(); });
    atmColshapes.length = 0;
    for (const atm of atmPositions) {
        mp.blips.new(108, new mp.Vector3(atm.x, atm.y, atm.z), {
            name: "Банкомат",
            color: 5,
            shortRange: true,
            scale: 0.7
        });
        const colshape = mp.colshapes.newSphere(atm.x, atm.y, atm.z, 1.5, 0);
        colshape.isATM = true;
        atmColshapes.push(colshape);
    }
    console.log(`[BANK] Создано ${atmColshapes.length} банкоматов`);
}

createBankBranches();
createATMs();

// ---------- Вспомогательные функции ----------
function isBankOpen() {
    const { hour } = mp.world.getTime();
    return (hour >= 9 && hour < 13) || (hour >= 14 && hour < 18);
}

function generateAccountNumber() {
    return Math.floor(1000000000 + Math.random() * 9000000000).toString();
}

async function getAccountInfo(charId) {
    const rows = await query('SELECT * FROM bank_accounts WHERE character_id = ?', [charId]);
    return rows[0] || null;
}

async function createAccount(charId, type) {
    let accountNumber;
    let attempts = 0;
    do {
        accountNumber = generateAccountNumber();
        attempts++;
        if (attempts > 10) throw new Error('Не удалось сгенерировать уникальный номер счёта');
    } while ((await query('SELECT id FROM bank_accounts WHERE account_number = ?', [accountNumber])).length > 0);
    await query(
        'INSERT INTO bank_accounts (character_id, account_number, type, balance) VALUES (?, ?, ?, ?)',
        [charId, accountNumber, type, 0]
    );
    return accountNumber;
}

function isPlayerInBank(player) {
    if (bankColshapes.some(cs => cs.isPointWithin(player.position))) return true;
    for (let b of bankBranches) {
        if (Math.hypot(player.position.x - b.x, player.position.y - b.y, player.position.z - b.z) < 10.0) return true;
    }
    return false;
}

function isPlayerInATM(player) {
    if (atmColshapes.some(cs => cs.isPointWithin(player.position))) return true;
    for (let a of atmPositions) {
        if (Math.hypot(player.position.x - a.x, player.position.y - a.y, player.position.z - a.z) < 5.0) return true;
    }
    return false;
}

// ---------- События коллайдеров ----------
mp.events.add('playerEnterColshape', (player, colshape) => {
    if (colshape.bankId) {
        if (player.getVariable('bankHintShown') !== colshape.bankId) {
            player.setVariable('bankHintShown', colshape.bankId);
            player.outputChatBox("!{#FFFF00}Нажмите E, чтобы открыть банк.");
        }
    } else if (colshape.isATM) {
        if (player.getVariable('atmHintShown') !== colshape) {
            player.setVariable('atmHintShown', true);
            player.outputChatBox("!{#FFFF00}Нажмите E, чтобы использовать банкомат.");
        }
    }
});

mp.events.add('playerExitColshape', (player, colshape) => {
    if (colshape.bankId) player.setVariable('bankHintShown', null);
    else if (colshape.isATM) player.setVariable('atmHintShown', null);
});

// ---------- Основное взаимодействие ----------
mp.events.add('bank:interact', async (player, typeReq) => {
    if (!player.loggedIn) {
        player.outputChatBox("!{#FF0000}Вы не авторизованы.");
        return;
    }
    if (!player.charId) {
        player.outputChatBox("!{#FF0000}Ошибка: персонаж не выбран.");
        return;
    }

    const inBank = isPlayerInBank(player);
    const inATM = isPlayerInATM(player);
    console.log(`[BANK] ${player.name} inBank=${inBank}, inATM=${inATM}`);

    if (inBank) {
        if (!isBankOpen()) {
            player.outputChatBox("!{#FF0000}Банк закрыт (9:00-18:00, перерыв 13:00-14:00). Используйте банкомат.");
            return;
        }
        const account = await getAccountInfo(player.charId);
        if (account) {
            player.call('bank:openBank', [JSON.stringify({
                hasAccount: true,
                accountNumber: account.account_number,
                type: account.type,
                balance: account.balance
            })]);
            console.log(`[BANK] Открытие банка для ${player.name} (счёт есть)`);
        } else {
            player.call('bank:openBank', [JSON.stringify({ hasAccount: false })]);
            console.log(`[BANK] Открытие банка для ${player.name} (счёта нет)`);
        }
    } else if (inATM) {
        const account = await getAccountInfo(player.charId);
        if (!account) {
            player.outputChatBox("!{#FF0000}У вас нет банковского счёта. Откройте его в отделении банка.");
            return;
        }
        player.call('bank:openATM', [JSON.stringify({
            balance: account.balance,
            cash: player.cash || 0
        })]);
        console.log(`[BANK] Открытие банкомата для ${player.name}`);
    } else {
        player.outputChatBox("!{#FF0000}Вы не находитесь рядом с банком или банкоматом.");
    }
});

mp.events.add('bank:close', (player) => {
    player.call('bank:close', []);
});

// ---------- Операции ----------
mp.events.add('bank:createAccount', async (player, type) => {
    try {
        const existing = await getAccountInfo(player.charId);
        if (existing) return player.call('bank:error', ['У вас уже есть счёт.']);
        const accountNumber = await createAccount(player.charId, type);
        player.call('bank:success', [`Счёт открыт! Номер: ${accountNumber}`]);
        const newAccount = await getAccountInfo(player.charId);
        updatePlayerBank(player, newAccount.balance);
    } catch (err) {
        console.error('[BANK] createAccount error:', err);
        player.call('bank:error', ['Ошибка при открытии счёта.']);
    }
});

mp.events.add('bank:deposit', async (player, amount) => {
    if (!player.loggedIn) return;
    if (!isPlayerInBank(player) && !isPlayerInATM(player)) {
        return player.call('bank:error', ['Вы не находитесь в банке или у банкомата.']);
    }
    try {
        const account = await getAccountInfo(player.charId);
        if (!account) return player.call('bank:error', ['У вас нет банковского счёта.']);
        const cash = player.cash || 0;
        if (amount > cash) return player.call('bank:error', ['Недостаточно наличных.']);
        if (amount <= 0) return player.call('bank:error', ['Некорректная сумма.']);

        const connection = await new Promise((resolve, reject) => {
            pool.getConnection((err, conn) => err ? reject(err) : resolve(conn));
        });
        try {
            await new Promise((resolve, reject) => connection.beginTransaction(err => err ? reject(err) : resolve()));
            await connection.query('UPDATE characters SET cash = cash - ? WHERE id = ?', [amount, player.charId]);
            await connection.query('UPDATE bank_accounts SET balance = balance + ? WHERE id = ?', [amount, account.id]);
            await new Promise((resolve, reject) => connection.commit(err => err ? reject(err) : resolve()));

            player.cash = cash - amount;
            updatePlayerCash(player, player.cash);
            updatePlayerBank(player, account.balance + amount);
            player.call('bank:success', [`Вы внесли ${amount}$ на счёт.`]);
            player.call('bank:balance', [account.balance + amount]);
        } catch (err) {
            await new Promise((resolve) => connection.rollback(() => resolve()));
            throw err;
        } finally {
            connection.release();
        }
    } catch (err) {
        console.error('[BANK] deposit error:', err);
        player.call('bank:error', ['Ошибка при выполнении операции.']);
    }
});

mp.events.add('bank:withdraw', async (player, amount) => {
    if (!player.loggedIn) return;
    if (!isPlayerInBank(player) && !isPlayerInATM(player)) {
        return player.call('bank:error', ['Вы не находитесь в банке или у банкомата.']);
    }
    try {
        const account = await getAccountInfo(player.charId);
        if (!account) return player.call('bank:error', ['У вас нет банковского счёта.']);
        if (amount > account.balance) return player.call('bank:error', ['Недостаточно средств на счёте.']);
        if (amount <= 0) return player.call('bank:error', ['Некорректная сумма.']);

        const connection = await new Promise((resolve, reject) => {
            pool.getConnection((err, conn) => err ? reject(err) : resolve(conn));
        });
        try {
            await new Promise((resolve, reject) => connection.beginTransaction(err => err ? reject(err) : resolve()));
            await connection.query('UPDATE characters SET cash = cash + ? WHERE id = ?', [amount, player.charId]);
            await connection.query('UPDATE bank_accounts SET balance = balance - ? WHERE id = ?', [amount, account.id]);
            await new Promise((resolve, reject) => connection.commit(err => err ? reject(err) : resolve()));

            player.cash = (player.cash || 0) + amount;
            updatePlayerCash(player, player.cash);
            updatePlayerBank(player, account.balance - amount);
            player.call('bank:success', [`Вы сняли ${amount}$ со счёта.`]);
            player.call('bank:balance', [account.balance - amount]);
        } catch (err) {
            await new Promise((resolve) => connection.rollback(() => resolve()));
            throw err;
        } finally {
            connection.release();
        }
    } catch (err) {
        console.error('[BANK] withdraw error:', err);
        player.call('bank:error', ['Ошибка при выполнении операции.']);
    }
});

mp.events.add('bank:transfer', async (player, targetAccount, amount) => {
    if (!player.loggedIn) return;
    if (!isPlayerInBank(player) && !isPlayerInATM(player)) {
        return player.call('bank:error', ['Вы не находитесь в банке или у банкомата.']);
    }
    try {
        const source = await getAccountInfo(player.charId);
        if (!source) return player.call('bank:error', ['У вас нет банковского счёта.']);
        const targetRows = await query('SELECT id, character_id FROM bank_accounts WHERE account_number = ?', [targetAccount]);
        if (targetRows.length === 0) return player.call('bank:error', ['Счёт получателя не найден.']);
        const target = targetRows[0];
        if (target.character_id === player.charId) return player.call('bank:error', ['Нельзя перевести на свой счёт.']);
        const amountNum = parseInt(amount);
        if (isNaN(amountNum) || amountNum <= 0) return player.call('bank:error', ['Некорректная сумма.']);
        if (source.balance < amountNum) return player.call('bank:error', ['Недостаточно средств.']);

        const connection = await new Promise((resolve, reject) => {
            pool.getConnection((err, conn) => err ? reject(err) : resolve(conn));
        });
        try {
            await new Promise((resolve, reject) => connection.beginTransaction(err => err ? reject(err) : resolve()));
            await connection.query('UPDATE bank_accounts SET balance = balance - ? WHERE id = ?', [amountNum, source.id]);
            await connection.query('UPDATE bank_accounts SET balance = balance + ? WHERE id = ?', [amountNum, target.id]);
            await new Promise((resolve, reject) => connection.commit(err => err ? reject(err) : resolve()));

            updatePlayerBank(player, source.balance - amountNum);
            const targetPlayer = mp.players.toArray().find(p => p.charId === target.character_id);
            if (targetPlayer) {
                const targetAcc = await getAccountInfo(target.character_id);
                if (targetAcc) updatePlayerBank(targetPlayer, targetAcc.balance);
                targetPlayer.outputChatBox(`!{#00FF00}На ваш счёт поступило ${amountNum}$ от ${player.name}.`);
            }
            player.call('bank:success', [`Переведено ${amountNum}$ на счёт ${targetAccount}.`]);
            player.call('bank:balance', [source.balance - amountNum]);
        } catch (err) {
            await new Promise((resolve) => connection.rollback(() => resolve()));
            throw err;
        } finally {
            connection.release();
        }
    } catch (err) {
        console.error('[BANK] transfer error:', err);
        player.call('bank:error', ['Ошибка при выполнении перевода.']);
    }
});

mp.events.add('bank:balance', async (player) => {
    const account = await getAccountInfo(player.charId);
    if (!account) return player.call('bank:error', ['У вас нет банковского счёта.']);
    player.call('bank:balance', [account.balance]);
});

// ---------- Вклады ----------
mp.events.add('bank:getDepositOptions', (player) => {
    const options = [
        { months: 1, rate: 3.0, min: 1000, max: 50000 },
        { months: 3, rate: 5.0, min: 5000, max: 100000 },
        { months: 6, rate: 8.0, min: 10000, max: 500000 }
    ];
    player.call('bank:showDepositOptions', [JSON.stringify(options)]);
});

mp.events.add('bank:createDeposit', async (player, amount, termMonths, interestRate) => {
    if (!player.loggedIn) return;
    if (!isPlayerInBank(player)) return player.call('bank:error', ['Вклады можно открыть только в отделении банка.']);
    try {
        const account = await getAccountInfo(player.charId);
        if (!account) return player.call('bank:error', ['У вас нет банковского счёта.']);
        if (amount > account.balance) return player.call('bank:error', ['Недостаточно средств на счёте.']);
        if (amount <= 0) return player.call('bank:error', ['Некорректная сумма.']);
        const activeDeposit = await query('SELECT id FROM bank_deposits WHERE character_id = ? AND status = "active"', [player.charId]);
        if (activeDeposit.length > 0) return player.call('bank:error', ['У вас уже есть активный вклад.']);

        const endDate = new Date();
        endDate.setMonth(endDate.getMonth() + termMonths);
        const connection = await new Promise((resolve, reject) => {
            pool.getConnection((err, conn) => err ? reject(err) : resolve(conn));
        });
        try {
            await new Promise((resolve, reject) => connection.beginTransaction(err => err ? reject(err) : resolve()));
            await connection.query(
                'INSERT INTO bank_deposits (character_id, amount, term_months, interest_rate, end_date) VALUES (?, ?, ?, ?, ?)',
                [player.charId, amount, termMonths, interestRate, endDate]
            );
            await connection.query('UPDATE bank_accounts SET balance = balance - ? WHERE id = ?', [amount, account.id]);
            await new Promise((resolve, reject) => connection.commit(err => err ? reject(err) : resolve()));

            updatePlayerBank(player, account.balance - amount);
            player.call('bank:success', [`Вклад на сумму ${amount}$ открыт. Срок: ${termMonths} мес., ставка: ${interestRate}%.`]);
            player.call('bank:balance', [account.balance - amount]);
        } catch (err) {
            await new Promise((resolve) => connection.rollback(() => resolve()));
            throw err;
        } finally {
            connection.release();
        }
    } catch (err) {
        console.error('[BANK] createDeposit error:', err);
        player.call('bank:error', ['Ошибка при открытии вклада.']);
    }
});

mp.events.add('bank:getDeposit', async (player) => {
    const deposit = await query(
        'SELECT amount, term_months, interest_rate, start_date, end_date FROM bank_deposits WHERE character_id = ? AND status = "active"',
        [player.charId]
    );
    if (deposit.length === 0) return player.call('bank:noDeposit');
    player.call('bank:showDeposit', [JSON.stringify(deposit[0])]);
});

mp.events.add('bank:getTariffs', (player) => {
    const tariffs = {
        start: { name: "Start", minDeposit: 0, maxWithdraw: 5000, interest: 0.5, description: "Базовый счёт" },
        premium: { name: "Premium", minDeposit: 5000, maxWithdraw: 50000, interest: 1.0, description: "Привилегированный" },
        business: { name: "Business", minDeposit: 50000, maxWithdraw: 500000, interest: 2.0, description: "Для бизнеса" }
    };
    player.call('bank:showTariffs', [JSON.stringify(tariffs)]);
});

// ---------- Периодическая обработка депозитов ----------
async function processDeposits() {
    try {
        const deposits = await query('SELECT * FROM bank_deposits WHERE status = "active" AND end_date <= NOW()');
        for (const dep of deposits) {
            const finalAmount = dep.amount + Math.floor(dep.amount * dep.interest_rate / 100);
            const connection = await new Promise((resolve, reject) => {
                pool.getConnection((err, conn) => err ? reject(err) : resolve(conn));
            });
            try {
                await new Promise((resolve, reject) => connection.beginTransaction(err => err ? reject(err) : resolve()));
                await connection.query('UPDATE bank_accounts SET balance = balance + ? WHERE character_id = ?', [finalAmount, dep.character_id]);
                await connection.query('UPDATE bank_deposits SET status = "completed" WHERE id = ?', [dep.id]);
                await new Promise((resolve, reject) => connection.commit(err => err ? reject(err) : resolve()));

                const player = mp.players.toArray().find(p => p.charId === dep.character_id);
                if (player) {
                    player.call('bank:notification', [`Ваш вклад на сумму ${dep.amount}$ завершён. Начислено ${finalAmount}$ на счёт.`]);
                    const acc = await getAccountInfo(dep.character_id);
                    if (acc) updatePlayerBank(player, acc.balance);
                }
            } catch (err) {
                await new Promise((resolve) => connection.rollback(() => resolve()));
                console.error('[BANK] Error processing deposit:', err);
            } finally {
                connection.release();
            }
        }
    } catch (err) {
        console.error('[BANK] Error in processDeposits:', err);
    }
}
setInterval(processDeposits, 10000);

console.log('[BANK] Система загружена');