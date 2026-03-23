// client_packages/hud_react_client.js

let hudBrowser = null;

function createHUD() {
    if (hudBrowser) {
        hudBrowser.destroy();
        hudBrowser = null;
    }
    hudBrowser = mp.browsers.new('package://hud_react/index.html');
    if (!hudBrowser) {
        mp.gui.chat.push('!{#FF0000}Не удалось загрузить HUD');
        return;
    }
    mp.gui.cursor.visible = false;
}

function destroyHUD() {
    if (hudBrowser) {
        hudBrowser.destroy();
        hudBrowser = null;
    }
}

// Скрываем стандартные названия улиц и районов в каждом кадре
mp.events.add('render', () => {
    // 7 – HUD_AREA_NAME (название района)
    // 9 – HUD_STREET_NAME (название улицы)
    mp.game.ui.hideHudComponentThisFrame(7);
    mp.game.ui.hideHudComponentThisFrame(9);
});

mp.events.add('playerReady', () => {
    createHUD();
    mp.events.callRemote('hud:requestData');
});

let locationInterval = null;
mp.events.add('playerReady', () => {
    if (locationInterval) clearInterval(locationInterval);
    locationInterval = setInterval(() => {
        const pos = mp.players.local.position;
        try {
            const streetHash = mp.game.pathfind.getStreetNameAtCoord(pos.x, pos.y, pos.z, 0, 0);
            const street = mp.game.ui.getStreetNameFromHashKey(streetHash.streetName);
            const areaHash = mp.game.zone.getNameOfZone(pos.x, pos.y, pos.z);
            const area = mp.game.ui.getLabelText(areaHash);
            mp.events.call('hud:updateLocation', street, area);
        } catch (e) {
            mp.events.call('hud:updateLocation', 'Неизвестно', 'Неизвестно');
        }
    }, 1000);
});

mp.events.add('hud:updateCash', (cash) => {
    if (hudBrowser) hudBrowser.execute(`window.updateCash(${cash})`);
});
mp.events.add('hud:updateBank', (bank) => {
    if (hudBrowser) hudBrowser.execute(`window.updateBank(${bank === null ? 'null' : bank})`);
});
mp.events.add('hud:updateLocation', (street, area) => {
    if (hudBrowser) hudBrowser.execute(`window.updateLocation('${street.replace(/'/g, "\\'")}', '${area.replace(/'/g, "\\'")}')`);
});

mp.events.add('playerQuit', () => {
    if (locationInterval) clearInterval(locationInterval);
    destroyHUD();
});

console.log('[HUD React] Клиент загружен (скрываем стандартные подписи)');