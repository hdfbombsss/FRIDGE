# FRIDGE: личный вклад и итоги ЛР 15–16

**Исполнитель:** Сковороднев Денис. **Раздел командного портфолио:** [#15](https://github.com/hdfbombsss/FRIDGE/issues/15), [#56](https://github.com/hdfbombsss/FRIDGE/issues/56).

## Гант → задача → результат в Git

[Гант](https://github.com/hdfbombsss/FRIDGE/blob/d38e139e9b2c29d50e9a615c571d793b2d381c46/docs/GANTT.md) и [карточка #38, ИСР 4.2.3](https://github.com/hdfbombsss/FRIDGE/issues/38) планировали каталог на 26–30 ноября, 11 чел.-ч. Результат виден в [коммите `7cdcdcf`](https://github.com/gribop/FRIDGE/commit/7cdcdcf15ccc5151645969a6855895ba8b40b05a) от 17 декабря, 21:13 UTC, и в [PR №1](https://github.com/hdfbombsss/FRIDGE/pull/1). [Интеграционный тест](https://github.com/gribop/FRIDGE/blob/94a4595b19a12401fbfa3b9708b1a84fd5ee0335/tests/test_api.py) дважды загружает каталог и проверяет, что API возвращает 10 уникальных рецептов; [CI для `94a4595`](https://github.com/gribop/FRIDGE/actions/runs/50164798526) прошёл. Это связь плана и артефакта, а не хронология старта: #38 создана 17 декабря в 22:06 UTC, уже после коммита. Фактические часы не подтверждены; наличие кода не равно командной приёмке или слиянию.

## Git Contributors / Network Graph

[Contributors](https://github.com/hdfbombsss/FRIDGE/graphs/contributors) · [Network Graph](https://github.com/hdfbombsss/FRIDGE/network). Срез: уникальные SHA в историях четырёх закреплённых вершин, общие предки учтены один раз. Вспомогательная ветка форка с повтором backend в подсчёт не включена. Contributors в `main` сам по себе не отражает работу, ещё не принятую из рабочих веток. Количество коммитов не измеряет трудозатраты и не охватывает работу в Issues.

| Участник | Коммитов в срезе | Подтверждённый вклад |
|---|---:|---|
| Пешков Никита (`hdfbombsss`) | 5 | ИСР, Гант и риски: история `main` до [`d38e139`](https://github.com/hdfbombsss/FRIDGE/commits/d38e139e9b2c29d50e9a615c571d793b2d381c46). |
| Сковороднев Денис (`gribop`) | 3 | Flask/PostgreSQL, каталог, подбор, CI и запуск: история ветки до [`94a4595`](https://github.com/gribop/FRIDGE/commits/94a4595b19a12401fbfa3b9708b1a84fd5ee0335), [PR №1](https://github.com/hdfbombsss/FRIDGE/pull/1). |
| Буглак Даниил (`aikaine`) | 2 | Пользовательский интерфейс, контракт и исправления по QA: история frontend до [`e6df32f`](https://github.com/hdfbombsss/FRIDGE/commits/e6df32f2438c301b7245c4d8de540dec1a8b448a). |
| Ярмов Никита (`BigXlopec`) | 2 | Тесты, отчёт и дефекты: история QA до [`652e55f`](https://github.com/hdfbombsss/FRIDGE/commits/652e55fea249a412f26f1f4073d9b3597c5e22d1), [PR №61](https://github.com/hdfbombsss/FRIDGE/pull/61). |

Топология: `d38e139 → 7cdcdcf → 4dd3c27 → 94a4595` (backend); `d38e139 → f24fbf9 → e6df32f` (frontend); `f24fbf9 → a355a36 → 652e55f` (QA). QA ответвился от исходной версии frontend; проверку исправлений нельзя считать проведённой по первому прогону.

## Аудит личного риска R-02

[Реестр рисков: RISK-A02](https://github.com/hdfbombsss/FRIDGE/blob/d38e139e9b2c29d50e9a615c571d793b2d381c46/docs/RISK_ACTIONS.md) · [командная задача №9](https://github.com/hdfbombsss/FRIDGE/issues/9).

Риск: внешний поставщик рецептов мог сорвать поиск или демонстрацию из-за недоступности, лимитов или отсутствия ключа. Стратегия: избежать зависимости. В опубликованной backend-ветке [10 рецептов хранятся в Git](https://github.com/gribop/FRIDGE/blob/94a4595b19a12401fbfa3b9708b1a84fd5ee0335/fridge/data/catalog.json), [загрузчик](https://github.com/gribop/FRIDGE/blob/94a4595b19a12401fbfa3b9708b1a84fd5ee0335/fridge/catalog.py) повторно загружает их в PostgreSQL, а тест подтверждает отсутствие дублей. Для проверенной реализации источник исключён из рабочего пути. Сбой внешнего поставщика и соблюдение исходного срока меры по этим материалам не подтверждены.

## Start–Stop–Continue: предложения к обсуждению

[Задача №14](https://github.com/hdfbombsss/FRIDGE/issues/14). Ниже предложения для командной ретроспективы, а не протокол встречи. Её проведение и согласие участников не подтверждены.

| Категория | Наблюдение | Действие на следующий спринт |
|---|---|---|
| Start | Карточка #38 появилась после первого коммита; старт работы по доске не восстановить. | При начале переносить задачу в In progress, указывать номер Issue в первом PR и сохранять даты переходов. |
| Stop | Backend CI и первый frontend QA проверяли разные ветки и ревизии. | Не объявлять общий DoD по зелёному CI одной ветки; принять результат только после проверки одного интеграционного SHA. |
| Continue | Локальный каталог воспроизводится в CI; QA задокументировал три проблемы в [#58](https://github.com/hdfbombsss/FRIDGE/issues/58), [#59](https://github.com/hdfbombsss/FRIDGE/issues/59), [#60](https://github.com/hdfbombsss/FRIDGE/issues/60). | Сохранять фиксированные данные, артефакты GitHub Actions и ссылки на дефекты; после исправлений повторять проверку на новом SHA. |
