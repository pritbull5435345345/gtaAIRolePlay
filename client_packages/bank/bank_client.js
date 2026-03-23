// client_packages/bank/bank_client.js
let bankBrowser = null;
let currentUI = null;

function escapeJS(str) {
    return String(str).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '\\"');
}

function openBankBrowser() {
    if (bankBrowser) {
        mp.gui.cursor.visible = true;
        return true;
    }
    const paths = ['package://bank/bank.html', 'bank/bank.html', 'client_packages/bank/bank.html'];
    for (let path of paths) {
        try {
            bankBrowser = mp.browsers.new(path);
            if (bankBrowser) {
                console.log(`[Bank] Browser created with path: ${path}`);
                break;
            }
        } catch (e) {
            console.log(`[Bank] Failed with path ${path}: ${e}`);
        }
    }
    if (!bankBrowser) {
        mp.gui.chat.push('!{#FF0000}Не удалось загрузить банк');
        return false;
    }
    mp.browsers.devTools(bankBrowser, true);
    mp.gui.cursor.visible = true;
    return true;
}

function closeBankBrowser() {
    if (bankBrowser) {
        bankBrowser.destroy();
        bankBrowser = null;
        mp.gui.cursor.visible = false;
    }
    currentUI = null;
}

// Проверка нажатия E (код 38) каждые 0 мс (каждый кадр)
setInterval(() => {
    if (mp.game.controls.isControlJustPressed(0, 38)) { // 38 = INPUT_CONTEXT (E)
        mp.events.callRemote('bank:interact', 'request');
        mp.gui.chat.push("!{#00FF00}Нажата E (банк)"); // отладка
    }
}, 0);

// Проверка Escape для закрытия
setInterval(() => {
    if (bankBrowser && mp.game.controls.isControlJustPressed(0, 73)) { // 73 = Escape
        closeBankBrowser();
    }
}, 0);

// Обработчики от сервера
mp.events.add('bank:openBank', (dataJson) => {
    if (!openBankBrowser()) return;
    const escaped = escapeJS(dataJson);
    bankBrowser.execute(`showBankUI('${escaped}')`);
    currentUI = 'bank';
});

mp.events.add('bank:openATM', (dataJson) => {
    if (!openBankBrowser()) return;
    const escaped = escapeJS(dataJson);
    bankBrowser.execute(`showATMUI('${escaped}')`);
    currentUI = 'atm';
});

mp.events.add('bank:showTariffs', (tariffsJson) => {
    if (bankBrowser) bankBrowser.execute(`showTariffs('${escapeJS(tariffsJson)}')`);
});
mp.events.add('bank:showDepositOptions', (optionsJson) => {
    if (bankBrowser) bankBrowser.execute(`showDepositOptions('${escapeJS(optionsJson)}')`);
});
mp.events.add('bank:showDeposit', (depositJson) => {
    if (bankBrowser) bankBrowser.execute(`showDeposit('${escapeJS(depositJson)}')`);
});
mp.events.add('bank:noDeposit', () => {
    if (bankBrowser) bankBrowser.execute('showNoDeposit()');
});
mp.events.add('bank:balance', (balance) => {
    if (bankBrowser) bankBrowser.execute(`showBalance(${balance})`);
});
mp.events.add('bank:success', (msg) => {
    if (bankBrowser) bankBrowser.execute(`showMessage('${escapeJS(msg)}', false)`);
});
mp.events.add('bank:error', (msg) => {
    if (bankBrowser) bankBrowser.execute(`showMessage('${escapeJS(msg)}', true)`);
});
mp.events.add('bank:notification', (msg) => {
    if (bankBrowser) bankBrowser.execute(`showNotification('${escapeJS(msg)}')`);
    else mp.gui.chat.push(msg);
});
mp.events.add('bank:atmCashUpdated', (cash) => {
    if (bankBrowser && currentUI === 'atm')
        bankBrowser.execute(`document.getElementById('atmCash').innerHTML = '${escapeJS(String(cash))}'`);
});
mp.events.add('bank:close', closeBankBrowser);

// Действия из HTML
mp.events.add('bank:createAccount', (type) => mp.events.callRemote('bank:createAccount', type));
mp.events.add('bank:deposit', (amount) => mp.events.callRemote('bank:deposit', amount));
mp.events.add('bank:withdraw', (amount) => mp.events.callRemote('bank:withdraw', amount));
mp.events.add('bank:transfer', (targetAccount, amount) => mp.events.callRemote('bank:transfer', targetAccount, amount));
mp.events.add('bank:balance', () => mp.events.callRemote('bank:balance'));
mp.events.add('bank:createDeposit', (amount, term, rate) => mp.events.callRemote('bank:createDeposit', amount, term, rate));
mp.events.add('bank:getDeposit', () => mp.events.callRemote('bank:getDeposit'));
mp.events.add('bank:getTariffs', () => mp.events.callRemote('bank:getTariffs'));
mp.events.add('bank:getDepositOptions', () => mp.events.callRemote('bank:getDepositOptions'));
mp.events.add('bank:closeUI', closeBankBrowser);

mp.gui.chat.push("!{#00FF00}[BANK] Клиент загружен");
console.log("[Bank] Client loaded");