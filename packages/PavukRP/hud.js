// packages/PavukRP/hud.js

mp.events.add('hud:requestData', (player) => {
    console.log(`[HUD] Запрос данных от ${player.name}, cash=${player.cash}, bank=${player.bank}`);
    if (!player.loggedIn || !player.charId) return;
    player.call('hud:updateCash', [player.cash || 0]);
    player.call('hud:updateBank', [player.bank !== undefined ? player.bank : null]);
});

function updatePlayerCash(player, newCash) {
    player.cash = newCash;
    player.call('hud:updateCash', [newCash]);
}

function updatePlayerBank(player, newBank) {
    player.bank = newBank;
    player.call('hud:updateBank', [newBank]);
}

module.exports = { updatePlayerCash, updatePlayerBank };