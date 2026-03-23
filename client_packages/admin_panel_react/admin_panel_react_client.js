// client_packages/admin_panel_react_client.js

let panelBrowser = null;

function openReactPanel() {
    if (panelBrowser) {
        panelBrowser.destroy();
        panelBrowser = null;
    }
    panelBrowser = mp.browsers.new('package://admin_panel_react/index.html');
    if (!panelBrowser) {
        mp.gui.chat.push('!{#FF0000}Не удалось загрузить React-панель');
        return;
    }
    mp.gui.cursor.visible = true;
    mp.events.callRemote('admin:panelReady');
}

function closePanel() {
    if (panelBrowser) {
        panelBrowser.destroy();
        panelBrowser = null;
        mp.gui.cursor.visible = false;
    }
}

mp.keys.bind(0x74, true, () => {
    if (panelBrowser) closePanel();
    else openReactPanel();
});

mp.events.add('admin:updatePlayerList', (playersJson) => {
    if (panelBrowser) {
        panelBrowser.execute(`window.updatePlayerList('${playersJson.replace(/'/g, "\\'")}')`);
    }
});

mp.events.add('admin:updateBanList', (bansJson) => {
    if (panelBrowser) {
        panelBrowser.execute(`window.updateBanList('${bansJson.replace(/'/g, "\\'")}')`);
    }
});

mp.events.add('admin:updateSearchResults', (resultsJson) => {
    if (panelBrowser) {
        panelBrowser.execute(`window.updateSearchResults('${resultsJson.replace(/'/g, "\\'")}')`);
    }
});

mp.events.add('admin:action', (dataString) => {
    mp.events.callRemote('admin:action', dataString);
});

mp.events.add('admin:closePanel', closePanel);

mp.events.add('admin:searchPlayers', (query) => {
    mp.events.callRemote('admin:searchPlayers', query);
});

console.log('[AdminPanel React] Клиент загружен');