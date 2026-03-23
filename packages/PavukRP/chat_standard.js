const CHAT_RANGE = 30;

mp.events.add('playerChat', (player, message) => {
    if (player.muteExpire && player.muteExpire > Date.now()) {
        player.outputChatBox('!{#FF0000}Вы в муте.');
        return false;
    }
    if (player.muteExpire === null) {
        player.outputChatBox('!{#FF0000}Вы в муте (навсегда).');
        return false;
    }
    const formatted = `!{#CCCCCC}[${player.id + 1}] ${player.name}: ${message}`;
    mp.players.forEachInRange(player.position, CHAT_RANGE, (p) => {
        if (p.loggedIn) p.outputChatBox(formatted);
    });
});
console.log('[CHAT] Стандартный чат загружен');