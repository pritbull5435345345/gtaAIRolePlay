// packages/PavukRP/admin/noclip.js

// Хранилище игроков с активным noclip (на случай, если нужно отслеживать)
const noclipPlayers = new Set();

function canUseNoclip(player) {
    if (!player.loggedIn) {
        player.outputChatBox("!{#FF0000}Вы не авторизованы.");
        return false;
    }
    if (player.adminLevel < 1) {
        player.outputChatBox("!{#FF0000}Недостаточно прав. Требуется уровень админа 1+.");
        return false;
    }
    return true;
}

// Обработка запроса от клиента
mp.events.add('requestToggleNoclip', (player) => {
    if (!canUseNoclip(player)) return;

    if (noclipPlayers.has(player)) {
        // Выключаем
        noclipPlayers.delete(player);
        player.call('disableNoclip');
        player.outputChatBox("!{#FFFF00}Noclip выключен.");
    } else {
        // Включаем
        noclipPlayers.add(player);
        player.call('enableNoclip');
        player.outputChatBox("!{#FFFF00}Noclip включён.");
    }
});

// Для совместимости с командами /noclip и /nc
mp.events.addCommand({
    'noclip': (player) => {
        mp.events.call('requestToggleNoclip', player);
    },
    'nc': (player) => {
        mp.events.call('requestToggleNoclip', player);
    }
});

// Очистка при выходе
mp.events.add('playerQuit', (player) => {
    if (noclipPlayers.has(player)) {
        noclipPlayers.delete(player);
    }
});

console.log('[NOCLIP] Загружен (проверка админа, управление с клиента)');