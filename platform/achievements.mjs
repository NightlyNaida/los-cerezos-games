// Каталог достижений платформы Los Cerezos Games.
// Общий файл: его читает и сервер (/api/profile), и браузер (/platform/profile.mjs).
//
// Как устроено:
//  • у каждой игры есть счётчики (stats). Тип "add" — копится (сыграно партий, побед…),
//    тип "max" — лучший результат (самый большой куш, больше всего денег…);
//  • достижение открывается, когда счётчик достигает goal;
//  • tier — редкость значка: 1 бронза, 2 серебро, 3 золото, 4 алмаз.
//
// Чтобы добавить достижения новой игре: допишите её в GAMES, её счётчики в STATS
// и сами достижения в ACHIEVEMENTS, а события — в /platform/ach-rules.mjs.

export const TIERS = {
  1: { name: "Бронза", short: "бронза" },
  2: { name: "Серебро", short: "серебро" },
  3: { name: "Золото", short: "золото" },
  4: { name: "Алмаз", short: "алмаз" },
};

// shape — силуэт значка (у каждой игры свой), enamel — цвет эмали.
export const GAMES = {
  all: { name: "Общие", icon: "⭐", shape: "star", enamel: "#3a4a8c" },
  monopoly: { name: "Слопопопия", icon: "🎲", shape: "coin", enamel: "#174e3d" },
  flip: { name: "FLIP'ОПОПИЯ", icon: "🌗", shape: "hex", enamel: "#2f6f3a" },
  mafia: { name: "Мафия", icon: "🎩", shape: "diamond", enamel: "#7a1f2b" },
  rasp: { name: "Распиздяй", icon: "🂠", shape: "shield", enamel: "#2d4f86" },
  babah: { name: "Носок судьбы", icon: "🧦", shape: "burst", enamel: "#6a3fb0" },
  podval: { name: "ПОДВАЛ", icon: "☢️", shape: "octagon", enamel: "#6b5a12" },
  obyasnyalovo: { name: "Объяснялово", icon: "🗣️", shape: "bubble", enamel: "#b0304f" },
};

export const STATS = {
  // Общие — сервер считает их сам из счётчиков игр и даты регистрации.
  "all.days": "derived",
  "all.played": "derived",
  "all.won": "derived",
  "all.tried": "derived",
  "all.dev": "derived",

  "monopoly.played": "add",
  "monopoly.won": "add",
  "monopoly.bankrupt": "add",
  "monopoly.jail": "add",
  "monopoly.auction": "add",
  "monopoly.upgrader": "add",
  "monopoly.sets": "max",
  "monopoly.hotel": "max",
  "monopoly.props": "max",
  "monopoly.cash": "max",

  "flip.played": "add",
  "flip.won": "add",
  "flip.rounds": "add",
  "flip.double": "add",
  "flip.triple": "add",
  "flip.flips": "add",
  "flip.catch": "add",
  "flip.caught": "add",
  "flip.dry": "add",
  "flip.big": "max",
  "flip.snow": "max",
  "flip.crowd": "max",

  "mafia.played": "add",
  "mafia.won": "add",
  "mafia.wonMafia": "add",
  "mafia.wonDon": "add",
  "mafia.wonCitizen": "add",
  "mafia.wonSheriff": "add",
  "mafia.wonDoctor": "add",
  "mafia.wonBeauty": "add",
  "mafia.wonManiac": "add",
  "mafia.wonAlive": "add",
  "mafia.firstNight": "add",
  "mafia.chat": "add",

  "rasp.played": "add",
  "rasp.won": "add",
  "rasp.safe": "add",
  "rasp.loser": "add",
  "rasp.accuse": "add",
  "rasp.falseAccuse": "add",
  "rasp.close": "add",
  "rasp.beat": "add",
  "rasp.take": "add",
  "rasp.wonHard": "add",
  "rasp.wonSix": "add",

  "babah.played": "add",
  "babah.won": "add",
  "babah.safe": "add",
  "babah.lost": "add",
  "babah.drop": "add",
  "babah.nope": "add",
  "babah.dump": "add",
  "babah.keys": "add",
  "babah.wash": "add",
  "babah.adult": "add",
  "babah.wonBig": "add",

  "podval.played": "add",
  "podval.won": "add",
  "podval.inside": "add",
  "podval.ark": "add",
  "podval.out": "add",
  "podval.revenge": "add",
  "podval.special": "add",
  "podval.expose": "add",
  "podval.lot": "add",
  "podval.firstOut": "add",
  "podval.crowd": "max",

  "obyasnyalovo.played": "add",
  "obyasnyalovo.won": "add",
  "obyasnyalovo.guessed": "add",
  "obyasnyalovo.explained": "add",
  "obyasnyalovo.drawn": "add",
  "obyasnyalovo.shown": "add",
  "obyasnyalovo.emoji": "add",
  "obyasnyalovo.three": "add",
  "obyasnyalovo.skip": "add",
  "obyasnyalovo.streak": "max",
};

const a = (game, id, tier, icon, name, desc, stat, goal) => ({ id: game + "." + id, game, tier, icon, name, desc, stat, goal });

export const ACHIEVEMENTS = [
  // ---------- Общие ----------
  // Медали за стаж — особые, «служебные»: золотая звезда с камнем, цвет камня = уровень (см. medals.mjs).
  { ...a("all", "welcome", 1, "", "Стаж: 1 уровень", "Завести профиль на сайте", "all.days", 0), service: 1 },
  { ...a("all", "week", 1, "", "Стаж: 2 уровень", "Профилю исполнилась неделя", "all.days", 7), service: 2 },
  { ...a("all", "month", 2, "", "Стаж: 3 уровень", "Профилю исполнился месяц", "all.days", 30), service: 3 },
  { ...a("all", "hundred", 3, "", "Стаж: 4 уровень", "Профилю исполнилось 100 дней", "all.days", 100), service: 4 },
  { ...a("all", "twohundred", 3, "", "Стаж: 5 уровень", "Профилю исполнилось 200 дней", "all.days", 200), service: 5 },
  { ...a("all", "year", 4, "", "Стаж: 6 уровень", "Профилю исполнился год", "all.days", 365), service: 6 },
  a("all", "tried6", 3, "🗺️", "Попробовал всё", "Сыграть хотя бы раз в 6 разных игр", "all.tried", 6),
  a("all", "tried7", 4, "🧭", "Мастер на все руки", "Сыграть во все 7 игр на сайте", "all.tried", 7),
  a("all", "played10", 1, "🎮", "Разогрев", "Сыграть 10 партий на сайте (в любые игры)", "all.played", 10),
  a("all", "played50", 2, "🕹️", "Завсегдатай", "Сыграть 50 партий на сайте", "all.played", 50),
  a("all", "played100", 3, "🔥", "Игроман", "Сыграть 100 партий на сайте", "all.played", 100),
  a("all", "played500", 4, "🌋", "Не вылезает из игр", "Сыграть 500 партий на сайте", "all.played", 500),
  a("all", "played1000", 4, "🌌", "Легенда платформы", "Сыграть 1000 партий на сайте", "all.played", 1000),
  a("all", "won10", 1, "🥉", "Победитель", "Выиграть 10 партий на сайте (в любые игры)", "all.won", 10),
  a("all", "won50", 2, "🥈", "Серийный победитель", "Выиграть 50 партий на сайте", "all.won", 50),
  a("all", "won100", 3, "🥇", "Сотня побед", "Выиграть 100 партий на сайте", "all.won", 100),
  a("all", "won250", 4, "👑", "Король сайта", "Выиграть 250 партий на сайте", "all.won", 250),
  a("all", "won500", 4, "🏆", "Абсолютный чемпион", "Выиграть 500 партий на сайте", "all.won", 500),
  a("all", "dev", 4, "💎", "Создатель игр", "За разработку игр на платформе", "all.dev", 1),

  // ---------- Слопопопия ----------
  a("monopoly", "first", 1, "🎲", "Первый бросок", "Доиграть партию до конца", "monopoly.played", 1),
  a("monopoly", "win", 1, "🏆", "Магнат", "Выиграть партию", "monopoly.won", 1),
  a("monopoly", "played10", 2, "💼", "Деловой человек", "Доиграть 10 партий", "monopoly.played", 10),
  a("monopoly", "played50", 3, "📈", "Волк с Уолл-стрит", "Доиграть 50 партий", "monopoly.played", 50),
  a("monopoly", "win10", 3, "🏦", "Олигарх", "Выиграть 10 партий", "monopoly.won", 10),
  a("monopoly", "win25", 4, "🏙️", "Хозяин Москвы", "Выиграть 25 партий", "monopoly.won", 25),
  a("monopoly", "set", 1, "🏘️", "Монополист", "Собрать все улицы одного цвета", "monopoly.sets", 1),
  a("monopoly", "sets3", 3, "🗺️", "Застройщик", "Владеть тремя цветными наборами одновременно", "monopoly.sets", 3),
  a("monopoly", "hotel", 2, "🏨", "Отельер", "Построить отель", "monopoly.hotel", 1),
  a("monopoly", "props", 2, "📜", "Землевладелец", "Владеть 12 участками одновременно", "monopoly.props", 12),
  a("monopoly", "cash", 2, "💰", "При деньгах", "Накопить 5 000 ₽ наличными", "monopoly.cash", 5000),
  a("monopoly", "cash2", 4, "💎", "Денег куры не клюют", "Накопить 15 000 ₽ наличными", "monopoly.cash", 15000),
  a("monopoly", "cash3", 4, "🪙", "Магнат века", "Накопить 30 000 ₽ наличными", "monopoly.cash", 30000),
  a("monopoly", "jail", 1, "🚔", "Добро пожаловать в тюрьму", "Попасть в тюрьму", "monopoly.jail", 1),
  a("monopoly", "jail5", 2, "⛓️", "Рецидивист", "Попасть в тюрьму 5 раз", "monopoly.jail", 5),
  a("monopoly", "auction", 2, "🔨", "Аукционист", "Выиграть 10 торгов", "monopoly.auction", 10),
  a("monopoly", "upgrader", 2, "🎰", "Азартный", "5 раз выиграть в апгрейдере", "monopoly.upgrader", 5),
  a("monopoly", "bankrupt", 1, "📉", "Банкрот", "Разориться и выбыть из партии", "monopoly.bankrupt", 1),

  // ---------- FLIP'ОПОПИЯ ----------
  a("flip", "first", 1, "🃏", "Первый матч", "Доиграть матч до конца", "flip.played", 1),
  a("flip", "win", 1, "🏆", "Первая победа", "Выиграть матч", "flip.won", 1),
  a("flip", "played25", 2, "☕", "Завсегдатай", "Доиграть 25 матчей", "flip.played", 25),
  a("flip", "win10", 2, "🎩", "Карточный шулер", "Выиграть 10 матчей", "flip.won", 10),
  a("flip", "win50", 4, "👑", "Повелитель колоды", "Выиграть 50 матчей", "flip.won", 50),
  a("flip", "rounds50", 3, "🔁", "Раунд за раундом", "Выиграть 50 раундов", "flip.rounds", 50),
  a("flip", "double", 1, "✌️", "Дуплет", "Выложить две одинаковые карты разом", "flip.double", 1),
  a("flip", "triple", 3, "🤟", "Трипл", "Выложить три одинаковые карты разом", "flip.triple", 1),
  a("flip", "flips", 2, "🌗", "День и ночь", "Перевернуть всё 30 раз", "flip.flips", 30),
  a("flip", "flips100", 3, "🌀", "Повелитель хаоса", "Перевернуть всё 100 раз", "flip.flips", 100),
  a("flip", "catch", 1, "👀", "Глазастый", "Поймать того, кто не крикнул «Последняя!»", "flip.catch", 1),
  a("flip", "catch10", 3, "🦅", "Ястребиный глаз", "Поймать соперников 10 раз", "flip.catch", 10),
  a("flip", "caught", 1, "🤐", "Язык проглотил", "Попасться, забыв крикнуть «Последняя!»", "flip.caught", 1),
  a("flip", "big", 3, "💰", "Большой куш", "Выиграть раунд, взяв 150+ очков", "flip.big", 150),
  a("flip", "snow", 3, "☃️", "Снежный ком", "Накопить штраф +10 и перекинуть его дальше", "flip.snow", 10),
  a("flip", "crowd", 2, "👥", "Полный стол", "Доиграть матч, где 8 и больше игроков", "flip.crowd", 8),
  a("flip", "dry", 4, "🧊", "Всухую", "Выиграть матч, когда у всех соперников 0 очков", "flip.dry", 1),

  // ---------- Мафия ----------
  a("mafia", "first", 1, "🍸", "Вечер в клубе", "Доиграть партию до конца", "mafia.played", 1),
  a("mafia", "win", 1, "🏆", "Первая победа", "Победить вместе со своей командой", "mafia.won", 1),
  a("mafia", "played25", 2, "🚬", "Завсегдатай клуба", "Доиграть 25 партий", "mafia.played", 25),
  a("mafia", "win10", 2, "🥃", "Свой в клубе", "Выиграть 10 партий", "mafia.won", 10),
  a("mafia", "win50", 4, "🎩", "Крёстный отец", "Выиграть 50 партий", "mafia.won", 50),
  a("mafia", "mafia", 1, "🔫", "Семья", "Победить за мафию", "mafia.wonMafia", 1),
  a("mafia", "mafia10", 3, "🎩", "Капо ди тутти", "Победить за мафию 10 раз", "mafia.wonMafia", 10),
  a("mafia", "don", 3, "🌹", "Дон", "Победить Доном мафии 5 раз", "mafia.wonDon", 5),
  a("mafia", "citizen", 1, "🥂", "Честный гражданин", "Победить мирным жителем", "mafia.wonCitizen", 1),
  a("mafia", "sheriff", 2, "🕵️", "Шерлок", "Победить комиссаром 3 раза", "mafia.wonSheriff", 3),
  a("mafia", "doctor", 2, "🩺", "Золотые руки", "Победить доктором 3 раза", "mafia.wonDoctor", 3),
  a("mafia", "beauty", 2, "💋", "Роковая красотка", "Победить красоткой 3 раза", "mafia.wonBeauty", 3),
  a("mafia", "maniac", 3, "🔪", "Сам за себя", "Победить маньяком", "mafia.wonManiac", 1),
  a("mafia", "alive", 3, "🛡️", "Пережил всех", "10 раз победить и дожить до финала", "mafia.wonAlive", 10),
  a("mafia", "firstnight", 1, "⚰️", "Первая жертва", "Погибнуть в первую же ночь", "mafia.firstNight", 1),
  a("mafia", "chat", 2, "💬", "Болтун", "Написать 100 сообщений в чат", "mafia.chat", 100),
  a("mafia", "chat500", 3, "🎙️", "Оратор", "Написать 500 сообщений в чат", "mafia.chat", 500),

  // ---------- Распиздяй ----------
  a("rasp", "first", 1, "🂠", "Первая раздача", "Доиграть партию до конца", "rasp.played", 1),
  a("rasp", "win", 1, "🥇", "Первым вышел", "Первым избавиться от карт", "rasp.won", 1),
  a("rasp", "win10", 2, "🧼", "Чистые руки", "Выйти первым 10 раз", "rasp.won", 10),
  a("rasp", "win50", 4, "👑", "Легенда двора", "Выйти первым 50 раз", "rasp.won", 50),
  a("rasp", "safe25", 3, "😎", "Не распиздяй", "25 раз выйти из игры, не оставшись последним", "rasp.safe", 25),
  a("rasp", "loser", 1, "🤡", "Распиздяй!", "Остаться последним с картами", "rasp.loser", 1),
  a("rasp", "loser10", 2, "🙈", "Хронический распиздяй", "Остаться последним 10 раз", "rasp.loser", 10),
  a("rasp", "accuse", 1, "🔍", "Глаз-алмаз", "Поймать соперника на косяке", "rasp.accuse", 1),
  a("rasp", "accuse10", 3, "⚖️", "Прокурор", "Поймать на косяке 10 раз", "rasp.accuse", 10),
  a("rasp", "false", 1, "🙊", "Напраслина", "Обвинить честного игрока", "rasp.falseAccuse", 1),
  a("rasp", "close", 2, "🔒", "Закрывашка", "Закрыть 25 кругов", "rasp.close", 25),
  a("rasp", "beat", 2, "🥊", "Бьющий", "Побить 200 карт", "rasp.beat", 200),
  a("rasp", "take", 2, "🧺", "Собиратель", "Забрать со стола 50 карт", "rasp.take", 50),
  a("rasp", "hard", 3, "🧠", "Без подсказок", "Выйти первым в режиме без подсказок", "rasp.wonHard", 1),
  a("rasp", "six", 4, "🏟️", "Король двора", "Выйти первым в партии на 6 игроков", "rasp.wonSix", 1),

  // ---------- Носок судьбы ----------
  a("babah", "first", 1, "🧦", "Первое утро в общаге", "Доиграть партию до конца", "babah.played", 1),
  a("babah", "win", 1, "🎓", "Отличник", "Первым уйти на пару", "babah.won", 1),
  a("babah", "played25", 2, "🛏️", "Старожил общаги", "Доиграть 25 партий", "babah.played", 25),
  a("babah", "win10", 2, "📚", "Ни одного прогула", "Первым уйти на пару 10 раз", "babah.won", 10),
  a("babah", "win50", 4, "🏅", "Красный диплом", "Первым уйти на пару 50 раз", "babah.won", 50),
  a("babah", "safe25", 3, "🏃", "Успел на пару", "25 раз не остаться последним", "babah.safe", 25),
  a("babah", "lost", 1, "🧦", "Последний носок", "Остаться в общаге последним", "babah.lost", 1),
  a("babah", "lost10", 2, "😴", "Хронический прогульщик", "Остаться в общаге последним 10 раз", "babah.lost", 10),
  a("babah", "drop", 1, "🙈", "Позорище", "Уронить Дырявый носок у всех на глазах", "babah.drop", 1),
  a("babah", "nope", 2, "🙅", "Мастер отмазок", "Отмазаться 10 раз", "babah.nope", 10),
  a("babah", "nope50", 3, "🛡️", "Неуязвимый", "Отмазаться 50 раз", "babah.nope", 50),
  a("babah", "dump", 2, "🫴", "Не моё!", "Подкинуть соседям 20 карт", "babah.dump", 20),
  a("babah", "dump100", 3, "🃏", "Щедрая душа", "Подкинуть соседям 100 карт", "babah.dump", 100),
  a("babah", "keys", 2, "🔑", "Ключник", "5 раз вернуть игрока в общагу за ключами", "babah.keys", 5),
  a("babah", "wash", 2, "🫧", "Прачечная", "10 раз отстирать Дырявый носок", "babah.wash", 10),
  a("babah", "wash30", 3, "🧺", "Химчистка", "30 раз отстирать Дырявый носок", "babah.wash", 30),
  a("babah", "adult", 3, "💋", "Бурная ночь", "Сыграть 25 карт 18+", "babah.adult", 25),
  a("babah", "big", 3, "🎪", "Душа компании", "Первым уйти на пару в партии на 5–6 игроков", "babah.wonBig", 1),

  // ---------- ПОДВАЛ ----------
  a("podval", "first", 1, "☢️", "Первая катастрофа", "Доиграть партию до конца", "podval.played", 1),
  a("podval", "win", 1, "🏆", "Победитель", "Оказаться среди победителей", "podval.won", 1),
  a("podval", "played25", 3, "📻", "Ветеран апокалипсиса", "Доиграть 25 партий", "podval.played", 25),
  a("podval", "win10", 2, "🎒", "Выживальщик", "Победить 10 раз", "podval.won", 10),
  a("podval", "win30", 4, "☣️", "Сталкер", "Победить 30 раз", "podval.won", 30),
  a("podval", "inside", 1, "🏠", "Своё место", "Дожить в подвале до финала", "podval.inside", 1),
  a("podval", "inside10", 3, "🛏️", "Старожил", "Дожить в подвале до финала 10 раз", "podval.inside", 10),
  a("podval", "ark", 3, "🚀", "Ковчег", "5 раз выйти на поверхность вместе с подвалом", "podval.ark", 5),
  a("podval", "out", 1, "🚪", "За дверь!", "Быть изгнанным из подвала", "podval.out", 1),
  a("podval", "revenge", 2, "😈", "Смеётся последним", "Быть изгнанным — и победить, потому что подвал не выжил", "podval.revenge", 1),
  a("podval", "firstout", 2, "🥾", "Первый на выход", "Вылететь в первом же раунде", "podval.firstOut", 1),
  a("podval", "lot", 2, "🎲", "Злой жребий", "Вылететь по жребию", "podval.lot", 1),
  a("podval", "special", 2, "🃏", "Козырь в рукаве", "Сыграть 5 особых карт", "podval.special", 5),
  a("podval", "special25", 3, "📦", "Мастер выживания", "Сыграть 25 особых карт", "podval.special", 25),
  a("podval", "expose", 1, "📁", "Компромат", "Достать компромат на соперника", "podval.expose", 1),
  a("podval", "crowd", 3, "🏚️", "Битком", "Доиграть партию на 10 и больше игроков", "podval.crowd", 10),

  // ---------- Объяснялово ----------
  a("obyasnyalovo", "first", 1, "🗣️", "Язык без костей", "Доиграть партию до конца", "obyasnyalovo.played", 1),
  a("obyasnyalovo", "win", 1, "🏆", "Первым на финише", "Выиграть партию", "obyasnyalovo.won", 1),
  a("obyasnyalovo", "played25", 2, "👥", "Душа вечеринки", "Доиграть 25 партий", "obyasnyalovo.played", 25),
  a("obyasnyalovo", "win10", 2, "🏅", "Понимаем друг друга", "Выиграть 10 партий", "obyasnyalovo.won", 10),
  a("obyasnyalovo", "win50", 4, "👑", "Король слов", "Выиграть 50 партий", "obyasnyalovo.won", 50),
  a("obyasnyalovo", "guess50", 2, "💡", "Догадливый", "Угадать 50 слов", "obyasnyalovo.guessed", 50),
  a("obyasnyalovo", "guess300", 3, "🧠", "Читаю мысли", "Угадать 300 слов", "obyasnyalovo.guessed", 300),
  a("obyasnyalovo", "explain100", 2, "📣", "Объяснятор", "Объяснить 100 слов", "obyasnyalovo.explained", 100),
  a("obyasnyalovo", "explain500", 4, "⚡", "Златоуст", "Объяснить 500 слов", "obyasnyalovo.explained", 500),
  a("obyasnyalovo", "streak5", 2, "🔥", "В ударе", "Объяснить 5 слов за один ход", "obyasnyalovo.streak", 5),
  a("obyasnyalovo", "streak8", 3, "🚀", "Скорострел", "Объяснить 8 слов за один ход", "obyasnyalovo.streak", 8),
  a("obyasnyalovo", "draw", 2, "✏️", "Художник", "Объяснить рисунком 25 слов", "obyasnyalovo.drawn", 25),
  a("obyasnyalovo", "gest", 2, "🎭", "Мим", "Объяснить жестами 25 слов", "obyasnyalovo.shown", 25),
  a("obyasnyalovo", "emoji", 2, "😜", "Говорю смайликами", "Объяснить эмодзи 25 слов", "obyasnyalovo.emoji", 25),
  a("obyasnyalovo", "three", 3, "3️⃣", "Краткость — сестра таланта", "Объяснить 10 слов, когда можно только три слова", "obyasnyalovo.three", 10),
  a("obyasnyalovo", "skip", 1, "⏭️", "Пас!", "Пропустить слово", "obyasnyalovo.skip", 1),
];

export const ACH_BY_ID = Object.fromEntries(ACHIEVEMENTS.map((x) => [x.id, x]));

// Счётчики, которые отвечают за «сыграно» и «выиграно» в каждой игре (для общих достижений).
export const PLAY_GAMES = ["monopoly", "flip", "mafia", "rasp", "babah", "podval", "obyasnyalovo"];

export const MAX_BADGES = 1; // сколько значков можно выставить рядом с аватаркой (на показ всем)

// Посчитать общие счётчики из игровых. created — время создания профиля (мс).
export function withDerived(stats, created, now = Date.now()) {
  const out = { ...stats };
  let played = 0;
  let won = 0;
  let tried = 0;
  for (const g of PLAY_GAMES) {
    const p = Number(stats[g + ".played"]) || 0;
    played += p;
    won += Number(stats[g + ".won"]) || 0;
    if (p > 0) tried++;
  }
  out["all.played"] = played;
  out["all.won"] = won;
  out["all.tried"] = tried;
  out["all.days"] = created ? Math.max(0, Math.floor((now - created) / 86400000)) : 0;
  return out;
}

// Какие достижения открыты при данных счётчиках.
export function unlockedBy(stats) {
  return ACHIEVEMENTS.filter((x) => (Number(stats[x.stat]) || 0) >= x.goal).map((x) => x.id);
}
