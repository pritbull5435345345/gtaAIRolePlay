let panelBrowser = null;

function openPanel() {
    mp.events.call('chat:setInputEnabled', false);
    if (panelBrowser) {
        panelBrowser.destroy();
        panelBrowser = null;
    }
    panelBrowser = mp.browsers.new('package://admin/panel.html');
    if (!panelBrowser) {
        console.error('[AdminPanel] Не удалось создать браузер');
        return;
    }
    mp.gui.cursor.visible = true;
    setTimeout(() => mp.events.callRemote('admin:panelReady'), 200);
}

function closePanel() {
    if (panelBrowser) {
        panelBrowser.destroy();
        panelBrowser = null;
    }
    mp.gui.cursor.visible = false;
    mp.events.call('chat:setInputEnabled', true);
}

mp.keys.bind(0x74, true, () => {
    if (panelBrowser) closePanel();
    else mp.events.callRemote('admin:openPanel');
});

mp.events.add('admin:showPanel', openPanel);
mp.events.add('admin:updatePlayerList', (j) => panelBrowser?.execute(`updatePlayerList('${j.replace(/'/g, "\\'")}')`));
mp.events.add('admin:updateBanList', (j) => panelBrowser?.execute(`updateBanList('${j.replace(/'/g, "\\'")}')`));
mp.events.add('admin:updateSearchResults', (j) => panelBrowser?.execute(`updateSearchResults('${j.replace(/'/g, "\\'")}')`));
mp.events.add('admin:action', (d) => mp.events.callRemote('admin:action', d));
mp.events.add('admin:closePanel', closePanel);
mp.events.add('admin:searchPlayers', (q) => mp.events.callRemote('admin:searchPlayers', q));
console.log('[AdminPanel] Клиент загружен');