mp.events.add('chat:setInputEnabled', (enabled) => {
    if (enabled) {
        mp.gui.chat.activate(true);
    } else {
        mp.gui.chat.activate(false);
    }
});