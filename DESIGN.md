# Дизайн-документ: каталог персонажів

**Практичне заняття №13 — Командний інтерфейс додатка**  
Версія 1.0 · TypeScript 5.8.3 / Node.js ≥ 20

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
| Представлення | `src/cli`, `cli.cjs`, `infra/terminal.cjs` | Вибір режиму, парсинг, реєстрація команд, діалог та вивід |
| Бізнес-логіка | `src/core`, `src/game`, `src/text` | Моделі персонажів, правила навчальної гри, дерево документа, звіти |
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
    CatalogInformationStrategy --> CatalogIndex
    CatalogInfrastructureStrategy --> CatalogIndex
    CatalogInformationStrategy --> CharacterSession
    CatalogIndex --> RemoteCatalog
    IRenderer <|.. CharacterProfileRenderer
    IRenderer <|.. CatalogListRenderer
    IRenderer <|.. LocalCharacterRenderer
```

У методичних вказівках запропоновано клас `ArgParser`. У цьому проєкті його роль виконують вже перевірені чисті функції `tokenize()` і `parse()` із практичних №11–12. Об’єкт `Request` відповідає моделі `Args`: селектор, позиційні аргументи й мапа опцій. Окремий клас-обгортка не потрібний. `BoundCommand` зберігає обробник, запит та IO.

### 3.3. Категорії команд

| Категорія | Реалізація | Команди |
|---|---|---|
| Інформаційні | `CatalogInformationStrategy`, `registerCharacterInformation` | `catalog`, `show`, `show-local`, `ls` |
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
    participant S as CatalogIndex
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

`IRenderer<T>` визначає контракт `render(value): string`. `CLI.display()` приймає будь-який сумісний рендерер. `CatalogListRenderer` відображає всі унікальні ідентифікатори; `CharacterProfileRenderer` — ім’я, ID, рідкість, стихію, тип зброї, опис, таланти та URL іконки; `LocalCharacterRenderer` — характеристики й графіку локального персонажа. Для власних персонажів типів warrior/healer додані локальні SVG. Для імпортованих графіка не копіюється в репозиторій: відображається URL, сформований за схемою API. Для сторонніх типів без графіки виводиться `not supplied`. Вибрано першу варіацію діаграми методичних вказівок: рендерер передається фасаду; домен не зобов’язаний реалізовувати інтерфейс представлення.

### 3.6. Збереження та оновлення каталогу

`refresh` звертається до `RemoteCatalog.list('characters')`, сортує й усуває дублікати. `catalog` використовує останній успішний список у пам’яті або виконує перше завантаження. Невдале оновлення не стирає попередній список. `show` завантажує детальний профіль за ID. `import-char` переносить вибраний профіль до локальної сесії, не змінюючи зовнішній каталог. `create char` запитує ім’я та тип. `ls char` показує локальний каталог. `save <name>` записує сесію в JSON; `load <name>` відновлює її. Список віддалених ID є тимчасовим кешем, а локальні персонажі та імпортовані профілі — частиною збереження. Запис через тимчасовий файл та перейменування захищає від часткового запису. Одночасні записи різних процесів не синхронізовані.

## 4. Шаблони та принципи

- **Facade:** `CLI` приховує диспетчеризацію команд і вивід.
- **Strategy:** `ICommandStrategy` для груп команд; `IRenderer<T>` для форматування. Додаткову стратегію можна встановити без редагування парсера.
- **Command:** `BoundCommand` інкапсулює готовий запит та виконання.
- **Adapter:** термінальний, файловий та HTTP-адаптери. `CommandStrategy` адаптує наявні функції реєстрації до об’єктного контракту.
- **Repository:** зберігання сесій через незалежний контракт. Composite, Visitor, Iterator, Abstract Factory та Builder у попередньому текстовому модулі залишені без змін.

SRP — парсинг, виконання, форматування та збереження відокремлено; OCP — додавання стратегій і рендерерів через контракти; LSP — реалізації рендерерів і стратегій взаємозамінні за їх контрактом; ISP — компактні `IO`, `RemoteCatalog`, `Repository`; DIP — підміна IO, репозиторію і віддаленого джерела в тестах.

## 5. Повторне використання коду

Вихідна база — практична №11 із двома модулями Characters і Text. З наданого архіву практичної №12 повторно скопійовані `src/cli/command.ts` і `src/cli/patterns/bound-command.ts`: ці два файли побайтово ідентичні відповідним файлам №11. Консольний файловий редактор №12 є окремим додатком і не включений як третій режим каталогу. Збережено 120 вихідних тестів без змін. Новий фасад використано у точці входу `cli.cjs`, а фабрика `createRegistry` підтримує старий контракт.

## 6. Тестування

`npm test` — компіляція та всі тести; `npm run test:cli13` — нові перевірки CLI. Використано стандартний Node test runner, ізольовані підміни IO/HTTP/Storage, локальний HTTP-сервер, а також запуск CLI як окремого процесу з тимчасовим JSON-файлом. Перевірки: стратегії, парсер, рендерери, кеш, невдале оновлення, помилкові ID, діалог, зображення, повторний запуск і ізоляція режимів. Всі 132 тести пройшли (120 попередніх + 12 нових). Фактичний журнал — `docs/test-results-13.txt`, демонстрація — `docs/demo-cli13.txt`.

## 7. Розгортання та обмеження

Node.js ≥ 20, npm, TypeScript 5.8.3; залежності виконання відсутні. Для локального запуску без мережі наявний тестовий HTTP-сервер, який повертає одного вигаданого тестового профілю (дані для тесту). Повнота реального каталогу залежить від стороннього API. Живий API не перевірявся виконанням коду; схема URL зображень перевірена за документацією [genshindev/api](https://github.com/genshindev/api). Локальні іконки SVG є умовними символами класів, а не портретами. Окремого GUI немає. Текст CLI англійською збережено для сумісності попередніх тестів. Інструкції публікації у `README.md`. Репозиторій підготовлено, але не опубліковано в обліковому записі GitHub.
