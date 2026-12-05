# Дизайн-документ: каталог персонажів

**Практичні заняття №13–14 — CLI та бізнес-логіка додатка**  
Версія 1.1 · TypeScript 5.8.3 / Node.js ≥ 20

## 1. Призначення та межі проєкту

Навчальний застосунок для перегляду каталогу персонажів, отримання відомостей із зовнішнього API, створення власних персонажів і збереження даних. Обрано тему №1 «Каталог персонажів». Раніше реалізовані текстовий редактор структурованих документів і навчальна гра збережені, але не є головним предметом оцінювання. Графічний інтерфейс планується в наступних практичних; поточний інтерфейс — CLI.

**Основні сценарії:** оновити список доступних персонажів; переглянути картку персонажа й посилання на зображення; імпортувати персонажа; створити власного персонажа в діалозі; зберегти каталог і завантажити його після перезапуску. Команди доступні в контексті одного процесу.

**Нефункціональні вимоги:** розділення відповідальності, розширюваність команд без зміни парсера, тестованість через підмінні залежності, перевірка вхідних даних, повідомлення про помилки без завершення циклу, сумісність JSON версії 1.

## 2. Архітектура додатка

```mermaid
flowchart LR
    U[Користувач] --> CLI[CLI / Presentation]
    GUI[GUI — майбутній] -.-> Core
    CLI --> Core[Core / Game / Text]
    CLI --> Ports[Repository / RemoteCatalog]
    Core --> Model[Моделі та правила]
    Ports --> Data[Data: DTO, mapper, JsonRepository]
    Ports --> Infra[Infra: HTTP, JSON storage]
    Data --> Store[(JSON)]
    Infra --> API[Зовнішній API]
```

| Шар | Модулі | Відповідальність |
|---|---|---|
| Представлення | `src/cli`, `src/presentation`, `cli.cjs`, `infra/terminal.cjs` | Вибір режиму, парсинг, реєстрація команд, діалог та вивід |
| Бізнес-логіка | `src/core`, `src/game`, `src/text` | Моделі персонажів, сервіс каталогу, фільтрація, правила навчальної гри, дерево документа, звіти |
| Постійність | `src/data`, `infra/file-storage.cjs` | Серіалізація, валідація, збереження і завантаження JSON |
| Інфраструктура | `src/infra`, `infra` | HTTP-клієнт, пам’ять, файловий адаптер, термінал |

CLI має сесії, які координують доменні об’єкти й репозиторій. Домен не залежить від фасаду CLI або Node readline. `CharacterSession` наразі розташований у командному модулі (спадщина попередньої роботи); для майбутнього GUI доцільно винести його до прикладного шару без зміни доменних моделей. GUI не реалізовано.

## 3. Користувацький інтерфейс: CLI

### 3.1. Режими й життєвий цикл

`npm start -- --chars` запускає каталог; `npm start -- --text` запускає структурований текст. Без параметрів користувач обирає режим у діалозі. `help` показує доступні команди. `exit` або EOF завершують програму. Помилковий ввід обробляється в циклі, а не завершує процес.

```mermaid
flowchart TD
    Start --> Mode{Аргумент режиму?}
    Mode -->|Так| Configure
    Mode -->|Ні| Dialog[Діалог вибору]
    Dialog --> Configure[Створення CLI та стратегій]
    Configure --> Read[Очікування команди]
    Read --> Quit{exit або EOF?}
    Quit -->|Так| End[Закриття термінала]
    Quit -->|Ні| Parse[Парсинг та валідація]
    Parse --> Dispatch[Виконання Command]
    Dispatch --> Output[Вивід або повідомлення про помилку]
    Output --> Read
```

### 3.2. Діаграма класів

```mermaid
classDiagram
    class CLI {
      +useStrategy(strategy) CLI
      +execCommand(raw, io) Promise~void~
      +display(renderer, value, io) void
      +help() string
    }
    class CommandRegistry {
      +register(name, help, handler, flags, options)
      +prepare(raw, io) Command
      +execute(raw, io)
      +help() string
    }
    class ICommandStrategy {
      <<interface>>
      +register(registry)
    }
    class IRenderer~T~ {
      <<interface>>
      +render(value) string
    }
    class Command {
      <<interface>>
      +execute()
    }
    class IO {
      <<interface>>
      +ask(prompt) Promise~string~
      +log(message)
    }
    CLI *-- CommandRegistry
    CLI ..> ICommandStrategy
    CLI ..> IRenderer
    CLI ..> IO
    CommandRegistry ..> Command
    Command <|.. BoundCommand
    ICommandStrategy <|.. CommandStrategy
    ICommandStrategy <|.. CatalogInformationStrategy
    ICommandStrategy <|.. CatalogInfrastructureStrategy
    CatalogInformationStrategy --> CharacterCatalogService
    CatalogInfrastructureStrategy --> CharacterCatalogService
    CatalogInformationStrategy --> CharacterSession
    CharacterCatalogService --> RemoteCatalog
    IRenderer <|.. CharacterProfileRenderer
    IRenderer <|.. CatalogListRenderer
    IRenderer <|.. LocalCharacterRenderer
```

У методичних вказівках запропоновано клас `ArgParser`. У цьому проєкті його роль виконують вже перевірені чисті функції `tokenize()` і `parse()` із практичних №11–12. Об’єкт `Request` відповідає моделі `Args`: селектор, позиційні аргументи й мапа опцій. Окремий клас-обгортка не потрібний. `BoundCommand` зберігає обробник, запит та IO.

### 3.3. Категорії команд

| Категорія | Реалізація | Команди |
|---|---|---|
| Інформаційні | `CatalogInformationStrategy`, `registerCharacterInformation` | `catalog`, `browse`, `show`, `show-local`, `ls` |
| Трансформативні | `registerCharacterActions` | `create`, `add`, `act` |
| Інфраструктурні | `CatalogInfrastructureStrategy`, `registerRemote`, `registerPersistence` | `refresh`, `remote-list`, `import-char`, `import-weapon`, `save`, `load`, `saves`, `delete-save`; `report` (звіт) |
| Системні | `CommandStrategy` | `help`, `exit` (цикл програми) |
| Текстові | `registerText`, `registerPersistence` | `pwd`, `print`, `add`, `rm`, `up`, `cd`, `export`, команди збереження |

`CommandStrategy` адаптує функції реєстрації зі старих практичних, а нові групи мають окремі класи. Усі стратегії встановлюються через `CLI.useStrategy`. Селектори у межах одного режиму унікальні. Парсер підтримує лапки, пробіли, екранування, `--option value`, `--option=value`, прапорці й `--` для позиційних аргументів. Невідомі та дубльовані опції відхиляються. Старі команди збережено.

### 3.4. Потік обробки команди

```mermaid
sequenceDiagram
    actor User as Користувач
    participant CLI
    participant R as CommandRegistry
    participant C as BoundCommand
    participant S as CharacterCatalogService
    participant A as RemoteCatalog
    participant V as IRenderer
    User->>CLI: execCommand("refresh", io)
    CLI->>R: execute(raw, io)
    R->>R: tokenize / parse / validate
    R->>C: execute()
    C->>S: refresh()
    S->>A: list(characters)
    A-->>S: IDs
    S-->>C: відсортований список
    C->>CLI: display(renderer, ids, io)
    CLI->>V: render(ids)
    V-->>CLI: текст
    CLI-->>User: io.log(text)
```

### 3.5. Представлення інформації

`IRenderer<T>` визначає контракт `render(value): string`. `CLI.display()` приймає будь-який сумісний рендерер. `CatalogListRenderer` відображає всі унікальні ідентифікатори; `CharacterProfileRenderer` — ім’я, ID, рідкість, стихію, тип зброї, опис, додаткові поля, таланти, сузір’я та URL іконки; `LocalCharacterRenderer` — характеристики й графіку локального персонажа. Для власних персонажів типів warrior/healer додані локальні SVG. Для імпортованих графіка не копіюється в репозиторій: відображається URL, сформований за схемою API. Для сторонніх типів без графіки виводиться `not supplied`. Вибрано першу варіацію діаграми методичних вказівок: рендерер передається фасаду; домен не зобов’язаний реалізовувати інтерфейс представлення.

### 3.6. Збереження та оновлення каталогу

`refresh` звертається до `RemoteCatalog.list('characters')`, сортує й усуває дублікати. `catalog` використовує останній успішний список у пам’яті або виконує перше завантаження. Невдале оновлення не стирає попередній список. `show` завантажує детальний профіль за ID. `import-char` переносить вибраний профіль до локальної сесії, не змінюючи зовнішній каталог. `create char` запитує ім’я та тип. `ls char` показує локальний каталог. `save <name>` записує сесію в JSON; `load <name>` відновлює її. Список віддалених ID є тимчасовим кешем, а локальні персонажі та імпортовані профілі — частиною збереження. Запис через тимчасовий файл та перейменування захищає від часткового запису. Одночасні записи різних процесів не синхронізовані.

## 4. Бізнес-логіка (CORE) — практичне заняття №14

### 4.1. Призначення

Тема №1 «Каталог персонажів» збережена з практичної №13. Основне завдання ядра — отримати структуровані відомості про персонажів, перевірити їх, сформувати незалежну від UI модель та забезпечити її використання в CLI і майбутньому GUI. Каталог не взаємодіє з реальним ігровим акаунтом. Математику ігрової механіки теми №2 у цій роботі не змінено.

### 4.2. Межі та напрямок залежностей

```mermaid
flowchart LR
    CLI[CLI] --> S[CharacterCatalogService / Core]
    GUI[GUI — наступний етап] -.-> S
    S --> P[RemoteCatalog port]
    A[GenshinClient / Infra] -. implements .-> P
    A --> HTTP[HTTP / JSON]
    A --> M[decodeCharacter / Data mapper]
    M --> D[CharacterProfile / Core]
    S --> D
    CLI --> VM[CharacterViewModelMapper / Presentation]
    GUI -.-> VM
    VM --> D
    VM --> V[Card / Detail ViewModel]
    R[JsonRepository / Data] --> D
```

| Компонент | Файл | Відповідальність |
|---|---|---|
| `RemoteCatalog` | `src/core/remote-models.ts` | Контракт зовнішнього каталогу |
| `CharacterProfile`, `TalentProfile`, `CharacterDetails` | `src/core/remote-models.ts` | Типізовані моделі домену, без HTTP і CLI |
| `CharacterCatalogService` | `src/core/character-catalog.ts` | Отримання індексу, профілів, пошук і фільтрація |
| `filterProfiles` | `src/core/character-catalog.ts` | Чиста функція фільтрації й сортування |
| `GenshinClient` | `src/infra/genshin-client.ts` | HTTP, тайм-аут, перевірка статусу, десеріалізація JSON |
| `decodeCharacter` | `src/data/remote-mapper.ts` | Перетворення зовнішньої структури в доменну |
| `readProfile` | `src/data/character-mapper.ts` | Спільна валідація нормалізованих і збережених профілів |
| `CharacterViewModelMapper` | `src/presentation/character-view-model.ts` | Моделі картки й деталей, URL іконки й картки |

Ядро залежить лише від власних моделей та абстракцій. `GenshinClient` реалізує порт `RemoteCatalog`; вибір конкретного клієнта виконується у точці компонування. Представлення не парсить сирий JSON. `CatalogIndex` із №13 залишено як сумісний експорт `CharacterCatalogService`; попередні імпорти не потрібно змінювати.

### 4.3. Контракт API та правила перетворення

Використано `https://genshin.jmp.blue`. `GET /characters` повертає масив ID; `GET /characters/{id}` — JSON конкретного персонажа. `GET /characters/{id}/icon` та `/card` є адресами графіки відповідно до схеми API. URL створюються в шарі представлення, завантаження картинки виконує майбутній GUI. `GenshinClient` має тайм-аут 10 секунд для кожного запиту й повертає помилку у разі невдалого HTTP-статусу. Джерело можна замінити для тестування.

| JSON API | Доменна модель | Правило |
|---|---|---|
| ID із маршруту, `name`, `rarity` | `id`, `name`, `rarity` | ID — сегменти латинських малих літер і цифр через дефіс; ім’я непорожнє після trim; рідкість — ціле число 1–5 |
| `description`, `vision`, `weapon` | однойменні поля | Рядки; відсутність або null → порожній рядок |
| `title`, `nation`, `affiliation`, `birthday`, `release`, `constellation` | `details.*` | Необов’язкові рядки; дата народження зберігається як текст, зокрема рік `0000` |
| `vision_key`, `weapon_type` | `details.visionKey`, `details.weaponType` | Нормалізація назв, без обмеження переліку значень |
| `skillTalents`, `passiveTalents` | `talents[]` | Об’єднання в масив із позначками `active` та `passive`; відсутні списки стають порожніми |
| `name`, `description`, `unlock`, `type`, `level`, `upgrades` таланту | `TalentProfile` | Назва обов’язкова, опис може бути порожнім, рівень — невід’ємне ціле, upgrades — масив пар name/value (рядки) |
| `constellations` | `details.constellations[]` | Назва, опис, умова відкриття, рівень |
| Інші поля (наприклад, outfits, ascension_materials) | не включаються | Свідомо обмежено поточним сценарієм каталогу; нові поля можна додати до mapper та моделі |

Вхідні JSON-значення мають тип `unknown`. Перевіряються типи до створення моделі; невідомі поля ігноруються, некоректні відомі поля породжують помилку. `immutableProfile()` створює захисну копію і заморожує профіль, таланти, характеристики талантів і сузір’я. Це зменшує ризик випадкової модифікації при передачі між компонентами. Збереження версії 1 із №13 залишаються читабельними; додаткові поля опційні, а нові дані зберігаються і відновлюються без втрат підтримуваних полів.

### 4.4. Діаграма класів бізнес-компоненти

```mermaid
classDiagram
    class RemoteCatalog {
        <<interface>>
        +list(kind)
        +character(id)
        +weapon(id)
    }
    class CharacterCatalogService {
        -ids
        +refresh()
        +list()
        +detail(id)
        +browse(query)
    }
    class GenshinClient {
        +list(kind)
        +character(id)
        +weapon(id)
    }
    class CharacterProfile {
        +id: string
        +name: string
        +rarity: number
        +vision: string
        +weapon: string
        +description: string
    }
    class TalentProfile {
        +name: string
        +description: string
        +kind: string
    }
    class CharacterDetails {
        +title: string
        +nation: string
        +affiliation: string
    }
    class CharacterViewModelMapper {
        +card(profile) CharacterCardViewModel
        +detail(profile) CharacterDetailViewModel
    }
    RemoteCatalog <|.. GenshinClient
    CharacterCatalogService --> RemoteCatalog : uses
    CharacterCatalogService --> CharacterProfile : returns
    CharacterProfile *-- TalentProfile
    CharacterProfile *-- CharacterDetails
    CharacterViewModelMapper ..> CharacterProfile
```

### 4.5. Алгоритми та потоки даних

`refresh()` запитує список ID, усуває дублікати, сортує та атомарно замінює кеш індексу після успішного запиту. `list()` використовує цей індекс або завантажує його. `detail(id)` повертає незалежний знімок профілю. `browse(query)` перевіряє рідкість, завантажує профілі групами не більше чотирьох одночасних запитів у межах одного виклику, а потім застосовує фільтр. Детальні профілі не кешуються між викликами; за помилки одного запиту весь browse завершується помилкою, а не приховує пошкоджені дані.

Нормалізація пошуку — `trim().toLowerCase()`. Пошук за підрядком імені, ID або титулу; стихія і зброя порівнюються точно після нормалізації (з урахуванням їх ключів); рідкість — числова рівність. Усі задані фільтри поєднуються оператором AND. Результат сортується за іменем, потім за ID, не змінюючи вхідний масив. Складність локального фільтрування O(n), сортування O(m log m), де m — кількість збігів. Запити по одному ID використовуються для сумісності наявного контракту; bulk endpoint не застосовується, а для великих каталогів майбутня оптимізація — bulk/pagination.

```mermaid
sequenceDiagram
    participant UI as CLI або GUI
    participant S as CharacterCatalogService
    participant A as GenshinClient
    participant API as Genshin API
    participant M as Data mapper
    participant VM as ViewModelMapper
    UI->>S: detail(id)
    S->>A: character(id)
    A->>API: GET /characters/id
    API-->>A: JSON
    A->>M: decodeCharacter(id, unknown)
    M->>M: validation + normalization
    M-->>A: CharacterProfile
    A-->>S: CharacterProfile
    S-->>UI: immutable profile
    UI->>VM: detail(profile)
    VM-->>UI: CharacterDetailViewModel
```

### 4.6. Інтеграція з GUI

`CharacterCardViewModel` має id, name, rarity, element, weapon, iconUrl. `CharacterDetailViewModel` доповнює її description, cardUrl, details і talents. Це звичайні JSON-сумісні дані, а не DOM-елементи. Окремий GUI може отримати профілі, сформувати картки, а згодом викликати detail за ID:

```typescript
const service = new CharacterCatalogService(new GenshinClient());
const mapper = new CharacterViewModelMapper();
const profiles = await service.browse({ vision: 'Pyro', rarity: 4 });
const cards = profiles.map(p => mapper.card(p));
const selected = cards[0];
if (selected) {
    const detail = mapper.detail(await service.detail(selected.id));
    // Передати detail у компонент графічного інтерфейсу.
}
```

CLI вже використовує той самий сервіс. Нова команда `browse --vision Pyro --rarity 4` демонструє роботу ядра; `show amber` показує наявні додаткові поля й сузір’я. Підготовка ViewModel не містить жодних залежностей від конкретного GUI-фреймворку.

### 4.7. Використання патернів та принципів

- **Mapper:** `decodeCharacter`, `readProfile` ізолюють зовнішню структуру JSON та валідацію від домену; `CharacterViewModelMapper` ізолює представлення.
- **Adapter / Ports:** `GenshinClient` під'єднує HTTP API до `RemoteCatalog`; можна підставити тестове джерело без змін ядра.
- **Facade / Application Service:** `CharacterCatalogService` надає простий інтерфейс до каталогу для різних UI.
- **Dependency Injection:** сервіс отримує порт у конструкторі. Раніше додані Command, Strategy та Repository зберігаються.
- **SRP / DIP:** домен не залежить від мережі, файлової системи чи термінала. **OCP:** нові поля або інше джерело реалізуються через mapper/adapter; GUI під'єднується без переписування ядра.

### 4.8. Джерела і межі перевірки

- Документація API: <https://github.com/genshindev/api> (контракти ендпойнтів та графіки).
- Приклад структури JSON: <https://github.com/genshindev/api/blob/mistress/assets/data/characters/amber/en.json>.
- Схема завдання — методичні вказівки практичної №14, тема №1.

Під час розробки DNS-резолвінг зовнішнього хоста не спрацював, тому живу відповідь API не отримано. Тести використовують синтетичні JSON-приклади у форматі API, у тому числі реальний локальний HTTP-сервер. Наявність усіх зображень на зовнішньому сервері та сумісність із кожним реальним профілем не підтверджено. Графічну оболонку ще не реалізовано; моделі підготовлено для її наступної розробки.

## 5. Шаблони та принципи

- **Facade:** `CLI` приховує диспетчеризацію команд і вивід.
- **Strategy:** `ICommandStrategy` для груп команд; `IRenderer<T>` для форматування. Додаткову стратегію можна встановити без редагування парсера.
- **Command:** `BoundCommand` інкапсулює готовий запит та виконання.
- **Adapter:** термінальний, файловий та HTTP-адаптери. `CommandStrategy` адаптує наявні функції реєстрації до об’єктного контракту.
- **Repository:** зберігання сесій через незалежний контракт. Composite, Visitor, Iterator, Abstract Factory та Builder у попередньому текстовому модулі залишені без змін.

SRP — парсинг, виконання, форматування та збереження відокремлено; OCP — додавання стратегій і рендерерів через контракти; LSP — реалізації рендерерів і стратегій взаємозамінні за їх контрактом; ISP — компактні `IO`, `RemoteCatalog`, `Repository`; DIP — підміна IO, репозиторію і віддаленого джерела в тестах.

## 6. Повторне використання коду

Вихідна база — практична №11 із двома модулями Characters і Text. З наданого архіву практичної №12 повторно скопійовані `src/cli/command.ts` і `src/cli/patterns/bound-command.ts`: ці два файли побайтово ідентичні відповідним файлам №11. Консольний файловий редактор №12 є окремим додатком і не включений як третій режим каталогу. Збережено всі 132 тести з №13 без змін. У №14 сервіс каталогу перенесено в Core, розширено моделі й mapper, додано окремий шар перетворення для UI. Новий фасад використано у точці входу `cli.cjs`, а фабрика `createRegistry` підтримує старий контракт.

## 7. Тестування

`npm test` — компіляція та всі тести; `npm run test:cli13` — нові перевірки CLI. Використано стандартний Node test runner, ізольовані підміни IO/HTTP/Storage, локальний HTTP-сервер, а також запуск CLI як окремого процесу з тимчасовим JSON-файлом. Перевірки: стратегії, парсер, рендерери, кеш, невдале оновлення, помилкові ID, діалог, зображення, повторний запуск і ізоляція режимів. У №13 було 132 тести. У №14 додано 14 тестів: валідація JSON, опційні поля, таланти й сузір’я, незмінність, сумісність збережень, фільтрація, обмеження паралельності, ViewModel, локальний HTTP і CLI. Усі 146 тестів пройшли. `npm run test:catalog14` — нові перевірки; фактичний журнал — `docs/test-results-14.txt`, демонстрація — `docs/demo-catalog14.txt`.

## 8. Розгортання та обмеження

Node.js ≥ 20, npm, TypeScript 5.8.3; залежності виконання відсутні. Для локального запуску без мережі наявний тестовий HTTP-сервер, який повертає одного вигаданого тестового профілю (дані для тесту). Повнота реального каталогу залежить від стороннього API. Живий API не перевірявся виконанням коду; схема URL зображень перевірена за документацією [genshindev/api](https://github.com/genshindev/api). Локальні іконки SVG є умовними символами класів, а не портретами. Окремого GUI немає. Текст CLI англійською збережено для сумісності попередніх тестів. Інструкції публікації у `README.md`. Репозиторій підготовлено, але не опубліковано в обліковому записі GitHub.
