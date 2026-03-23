// packages/PavukRP/auth.js

const mysql = require('mysql');
const bcrypt = require('bcrypt');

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

mp.events.add('playerReady', (player) => {
    player.loggedIn = false;
    player.accountId = null;
    player.login = null;
    player.charId = null;
    player.adminLevel = 0;

    player.call('showAuth');
});

mp.events.add('auth:login', async (player, login, password) => {
    try {
        if (player.loggedIn) {
            player.call('auth:result', [false, 'Вы уже авторизованы.']);
            return;
        }
        if (!login || !password) {
            player.call('auth:result', [false, 'Заполните все поля.']);
            return;
        }

        const accounts = await query('SELECT id, pass, admin FROM accounts WHERE login = ?', [login]);
        if (accounts.length === 0) {
            player.call('auth:result', [false, 'Неверный логин или пароль.']);
            return;
        }

        const account = accounts[0];
        const match = await bcrypt.compare(password, account.pass);
        if (!match) {
            player.call('auth:result', [false, 'Неверный логин или пароль.']);
            return;
        }

        // Проверка бана аккаунта
        const banCheck = await query(
            'SELECT expire_time FROM bans WHERE account_id = ? AND (expire_time IS NULL OR expire_time > NOW())',
            [account.id]
        );
        if (banCheck.length > 0) {
            const expire = banCheck[0].expire_time ? new Date(banCheck[0].expire_time).toLocaleString() : 'навсегда';
            player.call('auth:result', [false, `Ваш аккаунт заблокирован до ${expire}.`]);
            return;
        }

        player.loggedIn = true;
        player.accountId = account.id;
        player.login = login;
        player.adminLevel = account.admin;

        await query('UPDATE accounts SET lastIP = ? WHERE id = ?', [player.ip, account.id]);

        player.call('auth:result', [true, `Добро пожаловать, ${login}!`]);
        player.call('auth:success');
    } catch (error) {
        console.error('Login error:', error);
        player.call('auth:result', [false, 'Ошибка при входе.']);
    }
});

mp.events.add('auth:register', async (player, login, email, password, confirm, promocode) => {
    try {
        if (player.loggedIn) {
            player.call('auth:result', [false, 'Вы уже авторизованы.']);
            return;
        }
        if (!login || !email || !password || !confirm) {
            player.call('auth:result', [false, 'Заполните все обязательные поля.']);
            return;
        }
        if (password !== confirm) {
            player.call('auth:result', [false, 'Пароли не совпадают.']);
            return;
        }
        if (login.length < 3 || login.length > 16) {
            player.call('auth:result', [false, 'Логин должен быть от 3 до 16 символов.']);
            return;
        }
        if (password.length < 4) {
            player.call('auth:result', [false, 'Пароль должен быть минимум 4 символа.']);
            return;
        }

        const existing = await query('SELECT id FROM accounts WHERE login = ?', [login]);
        if (existing.length > 0) {
            player.call('auth:result', [false, 'Игрок с таким логином уже зарегистрирован.']);
            return;
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const regIP = player.ip;
        const socialClub = player.socialClub || 'unknown';

        await query(
            'INSERT INTO accounts (login, pass, regIP, lastIP, socialClub) VALUES (?, ?, ?, ?, ?)',
            [login, hashedPassword, regIP, regIP, socialClub]
        );

        player.call('auth:result', [true, 'Регистрация прошла успешно! Теперь войдите.']);
        player.call('auth:registrationSuccess');
    } catch (error) {
        console.error('Registration error:', error);
        player.call('auth:result', [false, 'Ошибка при регистрации.']);
    }
});

console.log('[AUTH] Система авторизации загружена');