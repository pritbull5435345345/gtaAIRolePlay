let authBrowser = null;

function openAuth() {
    mp.events.call('chat:setInputEnabled', false);
    if (authBrowser) {
        authBrowser.destroy();
        authBrowser = null;
    }
    authBrowser = mp.browsers.new('package://auth/auth.html');
    if (!authBrowser) {
        mp.gui.chat.push('!{#FF0000}Не удалось загрузить auth.html');
        return;
    }
    mp.gui.cursor.visible = true;
}

function closeAuth() {
    if (authBrowser) {
        authBrowser.destroy();
        authBrowser = null;
    }
    mp.gui.cursor.visible = false;
    mp.events.call('chat:setInputEnabled', true);
}

mp.events.add('showAuth', openAuth);

mp.events.add('auth:success', () => {
    mp.events.callRemote('characters:request');
});

mp.events.add('showCharacters', (charactersJson) => {
    if (authBrowser) {
        setTimeout(() => {
            authBrowser.execute(`showCharactersView('${charactersJson.replace(/'/g, "\\'")}')`);
        }, 300);
    }
});

mp.events.add('auth:result', (success, message) => {
    if (authBrowser) {
        authBrowser.execute(`showError('${message.replace(/'/g, "\\'")}')`);
    } else {
        mp.gui.chat.push(message);
    }
});

mp.events.add('auth:registrationSuccess', () => {
    if (authBrowser) {
        authBrowser.execute('showRegistrationSuccess()');
    }
});

mp.events.add('characters:result', (success, message) => {
    if (authBrowser && !success) {
        authBrowser.execute(`showError('${message.replace(/'/g, "\\'")}')`);
    }
    if (success) {
        mp.events.callRemote('characters:request');
    }
});

mp.events.add('closeAuth', closeAuth);

mp.events.add('auth:login', (l, p) => mp.events.callRemote('auth:login', l, p));
mp.events.add('auth:register', (l, e, p, c, pr) => mp.events.callRemote('auth:register', l, e, p, c, pr));
mp.events.add('characters:create', (f, l, a, g) => mp.events.callRemote('characters:create', f, l, a, g));
mp.events.add('characters:select', (id) => { mp.events.callRemote('characters:select', id); closeAuth(); });

console.log('auth_client.js загружен');