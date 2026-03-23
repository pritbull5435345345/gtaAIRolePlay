/*

Сервер сделан Discord: челавек паук#9555
Для коммерческого (и не только) использования!

Если Вы распостраняете данную сборку/основу
указание автора и ссылку на действующий репозиторий

https://github.com/SashaGoncharov19/pavukrp-gamemode

                  обязательное!

    */


//Это основной файл подключения всех скриптов и т.п.
//
require ('./admin/noclip.js');

require('./auth/auth_client');

//require('./admin/admin_panel_client');

require('./chat/chat_controller');

require('./admin_panel_react/admin_panel_react_client');

require('./hud_react/hud_react_client');

require('./bank/bank_client');