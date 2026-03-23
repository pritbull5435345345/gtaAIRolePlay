/*

Сервер сделан Discord: челавек паук#9555
Для коммерческого (и не только) использования!

Если Вы распостраняете данную сборку/основу
указание автора и ссылку на действующий репозиторий

https://github.com/SashaGoncharov19/pavukrp-gamemode

                  обязательное!

    */

//Евенты сервера
require ('./events/events.js');

//Команды сервер
require ('./commands/commands.js');

//Загружаем главные компоненты сервера
require ('./system/DB.js');

//Загружаем логин панель
require('./auth');

//Создаем персонажа
require('./characters');

//Система чата
require('./chat_standard');

//Система адмиристрирования
require('./admin');

require('./admin/noclip');

require('./admin/admin_panel');

require('./bank');

//Система hud
require('./hud');
require('./world');

console.log('[SERVER] Сервер загружен!');