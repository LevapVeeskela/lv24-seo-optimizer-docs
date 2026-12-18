---
title: Источники данных и квоты
description: Матрица возможностей провайдеров, аутентификация, квоты, задержка данных, усечение и ограничения LV24 SEO Optimizer.
---

# Источники данных и квоты

**Версии (2026-12-18).** Движок [0.18.2](https://pypi.org/project/lv24-seo/0.18.2/) опубликован; актуальный опубликованный Desktop — [0.11.0](https://github.com/LevapVeeskela/lv24-seo-optimizer-desktop/releases/tag/v0.11.0) (встроенный движок 0.18.2). Подробное руководство ниже первоначально проверено на движке 0.15.2 / Desktop 0.9.8. Новые возможности и условия безопасного обновления описаны в [релизах](/ru/release/) и [документации тега](https://github.com/LevapVeeskela/lv24-seo-optimizer/tree/v0.18.2/docs).

Каждое число, которое печатает инструмент, приходит из API провайдера или из собственного обхода. У каждого источника есть жёсткие лимиты, и инструмент сообщает о них, а не делает вид, что данные полные. Путь по умолчанию использует только бесплатные тарифы; платный провайдер не требуется.

См. также: [Отчёты и диффы](/ru/reports/), [Обход и аудит](/ru/crawl/), [Автоматизация и доставка](/ru/automation/), [MCP и навыки агентов](/ru/mcp/).

## Матрица возможностей

| Источник | Чтение | Запись (с подтверждением) | Аутентификация | Бесплатная квота | Задержка данных |
|---|---|---|---|---|---|
| Google Search Console | Аналитика поиска с фильтрами/типом/data-state, сайты, карты сайта, URL Inspection | Отправка карты сайта; отключена (`WRITE_DISABLED`, нужен полный scope `webmasters`) | Bearer-токен доступа (`webmasters.readonly` для чтения) или JSON-ключ сервисного аккаунта | 1 200 запросов/мин на сайт и на пользователя; 50 000 строк/день/сайт/тип; URL Inspection 2 000/день, 600/мин | 2–3 дня; `data_age_days` не меньше 3 |
| Yandex Webmaster | Сводка, история SQI, индексирование, URL в поиске и события, примеры, карты сайта, история запросов, очередь переобхода, запросы, диагностика, битые ссылки | Очередь переобхода (с воротами; один POST на URL, с ограничением по остатку дневной квоты) | OAuth-токен, scope `webmaster:hostinfo` | Бесплатно; глобальные RPD/RPS не опубликованы; аналитика запросов нестабильна примерно выше 10 тыс. запросов/час | Около 4 дней |
| Yandex Metrika | Органические и все визиты/пользователи; органические страницы, поисковые фразы, устройства, страны, вовлечённость, цели и bytime | Нет | OAuth-токен, scope `metrika:read` | 5 000 запросов/день/пользователь; 30 rps/IP; 3 параллельно; `/stat/v1/data` 200 запросов за 5 минут; до 100 тыс. строк, 20 метрик и 10 измерений на запрос | Reporting API; сэмплирование сообщается |
| Bing Webmaster | Статистика запросов/страниц, дневной трафик, шестимесячный обход, связки запрос/страница, данные URL и дочерних URL, роли сайта, сайты аккаунта, проблемы обхода, квота, фиды sitemap | Отправка карты сайта, отправка URL и IndexNow (все с воротами) | Один API-ключ на пользователя | Бесплатно; остаток дневной/месячной квоты сообщает `GetUrlSubmissionQuota`; 500 URL на пакет | Возраст по самой новой датированной строке; пустая статистика — `no_rows_for_window` |
| Chrome UX Report (CrUX) | Полевые p75 LCP, INP, CLS и другие метрики; недельная история p75; период сбора | Нет | API-ключ | 150 запросов/мин на проект, увеличить нельзя | Скользящее окно 28 дней; `data_age_days` из `collectionPeriod.lastDate` |
| PageSpeed Insights (PSI) | Лабораторные оценки Lighthouse и до 100 ограниченных аудитов на URL | Нет | API-ключ необязателен; без ключа работает с меньшей квотой | Около 25 тыс. запросов/день | Живой лабораторный запуск |
| GA4 (опционально) | Органические страницы входа, сессии, ключевые события | Нет | Учётные данные Google Analytics Data API | Действует квота провайдера | Ориентировочно; порогование может скрывать строки |
| Собственный обход | Страницы, проблемы, граф ссылок, покрытие карты сайта | Нет | Нет | Локально | Текущий запуск |
| Логи | Триаж ботов по User-Agent для JSON access-логов nginx; не доказательство проверенного краулера | Нет | Локальный файл | Локально | Окно лога |

GA4 — необязательная точка интеграции, а не часть пути по умолчанию. Поставляемые провайдеры: GSC, Yandex Webmaster, Yandex Metrika, Bing, CrUX и PSI. Платные адаптеры для SERP и ссылок (DataForSEO, SerpApi и другие) запланированы или только описаны; в 0.14.0 ни один не поставляется.

## Аутентификация

```bash
lv24-seo auth status --json
lv24-seo auth set --provider gsc --stdin
lv24-seo auth set --provider gsc_oauth_secret --stdin
lv24-seo auth login --provider gsc
lv24-seo auth login --provider yandex --url-only --json
lv24-seo auth logout --provider gsc
```

`auth set` принимает `gsc`, `yandex`, `metrika`, `bing`, `crux`, `psi`, `smtp`, `telegram`, `gsc_oauth_secret` и `yandex_oauth_secret`. Секрет читается из stdin или скрытого запроса, сохраняется в системный keychain, а команда печатает только `{provider, stored, source}`. Значение никогда не выводится, не попадает в логи и не записывается в `seo.toml`. Если недоступны ни keychain, ни файловый fallback, команда завершается ошибкой `WRITE_DISABLED`.

| Провайдер | Переменная окружения |
|---|---|
| GSC | `LV24_SEO_GSC_TOKEN` |
| Yandex Webmaster | `LV24_SEO_YANDEX_WEBMASTER_TOKEN` |
| Yandex Metrika | `LV24_SEO_YANDEX_METRIKA_TOKEN` |
| Bing | `LV24_SEO_BING_API_KEY` |
| CrUX | `LV24_SEO_CRUX_API_KEY` |
| PSI | `LV24_SEO_PSI_API_KEY` |
| SMTP | `LV24_SEO_SMTP_PASSWORD` |
| Telegram | `LV24_SEO_TELEGRAM_BOT_TOKEN` |

Порядок разрешения: окружение, затем опциональный keychain, затем файловый fallback с явным включением. Значения из окружения всегда побеждают и доступны только для чтения: `auth set` и `auth logout` отказывают, пока соответствующая переменная установлена. Сначала снимите её в оболочке.

Поддержка keychain приходит из опционального extra:

```bash
pip install "lv24-seo[secrets]"
```

Без keychain headless-fallback — это `data/secrets.json` с режимом `0600`, включаемый только через `LV24_SEO_ALLOW_FILE_SECRETS=1`. Пока fallback активен, каждый запуск предупреждает; в Windows режим не обеспечивается файловой системой.

GSC, Yandex Webmaster и Yandex Metrika могут использовать OAuth-коннектор вместо вставленного токена. `auth login --provider gsc` выполняет loopback-поток Desktop-app с S256 PKCE; `auth login --provider yandex|metrika` использует redirect `verification_code`, а `--url-only` возвращает URL авторизации без браузера и записи токена. Токены хранятся по провайдеру в связке ключей и обновляются за 60 секунд до истечения; неудачное обновление возвращает `AUTH_INVALID` с точной командой входа. `auth status --json` добавляет объект `oauth`, а `doctor` — некритичные проверки готовности с восемью стабильными кодами, поэтому отсутствующий client id, secret, token, scope или redirect называется до попытки входа. Client id — публичная конфигурация в `[auth.gsc]`/`[auth.yandex]`; client secret хранится через `auth set --provider gsc_oauth_secret|yandex_oauth_secret --stdin`.

GSC сохраняет резервный сервисный аккаунт для автономных запусков: движок обменивает подписанный JWT на access token и обновляет его до истечения. Google-приложение в **Testing** истекает refresh token через 7 дней. Bing, IndexNow, CrUX и PSI остаются на API-ключах, потому что у этих провайдеров нет OAuth. `auth status` сообщает только наличие и источник хранения; API-вызов не выполняется, поэтому наличие не доказывает валидность или права.

## Квоты, задержка и усечение

Квоты провайдеров ограничиваются консервативными клиентскими token bucket до отправки запроса. Ответ 429 или исчерпанная квота становятся типизированной ошибкой, а не частичным успехом. Основные лимиты, которые нужно учитывать:

- Аналитика GSC ограничена 50 000 строк на день, сайт и тип поиска. Последняя страница, точно заполнившая лимит, помечается `truncated: true` с `rows_cap_50000`; меньший лимит вызывающего даёт предупреждение с его значением. Полная страница не доказывает, что за лимитом нет строк.
- Усечённый результат GSC вообще не содержит `total`. Точное число строк рядом с `truncated: true` читается как полный ответ, поэтому итог сообщается только когда обход закончился неполной страницей.
- GSC публикует данные с задержкой 2–3 дня, поэтому `data_age_days` не меньше 3. Окно, заканчивающееся сегодня, никогда не выглядит свежим.
- Группировка GSC теряет строки. Никогда не сравнивайте сумму ответа с группировкой по `page` с суммой ответа по `query` и не запрашивайте оба измерения, чтобы сравнить с негруппированным итогом.
- Yandex Webmaster отдаёт топ-3 000 запросов за период, до 500 на страницу, и не поддерживает соединение запроса со страницей. Отсутствующие строки неизвестны, а не нулевые.
- Обычный `count` в ответе Webmaster — это размер страницы, а не общий итог, поэтому он больше не останавливает пагинацию раньше времени и не скрывает строки.
- Загруженный хост Yandex с пустой историей индексирования или событий поиска — это пустой ответ с `total: 0` и ограничением `empty_history`, а не `degraded_host`. Деградированным считается только `404` или явный payload `HOST_NOT_LOADED`.
- Yandex Metrika по умолчанию сэмплирует (`accuracy=medium`). Сэмплированный ответ несёт ограничение `sampled` и предупреждение; сохраняйте флаг точности вместе со значением.
- `limit` в Metrika — это размер страницы, а не размер результата. Клиент обходит `stat/v1/data` через `offset` до `total_rows`, неполной страницы или лимита; один вызов ограничен 10 000 строк и 100 страницами, что укладывается в квоту 200 запросов за 5 минут даже при крошечном размере страницы. Полная страница без `total_rows` помечается `truncated`, а не выглядит полной; агрегатный вызов без измерений — одна строка, которая никогда не листается.
- CrUX возвращает 404, если у URL слишком мало трафика; это становится `low_traffic`, а не нулевой оценкой.
- PSI — лабораторные данные. Не усредняйте лабораторные запуски и не смешивайте их с полевыми данными CrUX.
- У статистики Bing нет окна дат в API, поэтому отчёт не показывает сравнение с предыдущим периодом для Bing. `data_age_days` берётся из самой новой датированной строки: `Date` для статистики запросов/страниц/трафика/обхода/связок, `LastCrawled` (с запасным `Submitted`) для фидов sitemap и `LastCrawledDate` для данных URL. У `GetCrawlIssues` и `GetUserSites` нет даты, они сообщают `0`, что не доказывает свежесть. Ответ статистики или связок с 0 строк несёт `no_rows_for_window`; поиск или список без строк — `provider_returned_no_rows`. Ни то, ни другое не является «нулём показов».

Каждый ограниченный ответ несёт одни и те же поля честности: `truncated`, `total`, возраст данных в днях (`data_age_days`) и `limitations[]`. `rows` — число возвращённых строк, а не итог. `total` присутствует, только когда провайдер или хранилище могут его сообщить.

Стабильные коды ограничений:

| Код | Значение |
|---|---|
| `rows_cap_50000` | GSC достиг лимита 50 000 строк; полная последняя страница потенциально усечена |
| `no_query_page_join` | Провайдер не может соединить запросы со страницами в одном наборе |
| `top_3000_queries` | Данные запросов Yandex ограничены топ-3 000 |
| `sampled` | Metrika вернула сэмплированные данные |
| `low_traffic` | У CrUX слишком мало трафика для URL или origin |
| `degraded_host` | Yandex сообщает, что хост загружен не полностью |
| `empty_history` | У загруженного хоста Yandex нет истории индексирования или событий поиска за окно |
| `one_url_per_call` | URL Inspection обрабатывает один URL за вызов, без пакета |
| `inspection_reflects_last_crawl` | URL Inspection описывает последний обход Google, а не живой тест |
| `no_per_url_sitemap_errors` | Yandex или Bing не раскрывает детали ошибок карты сайта по URL |
| `sitemap_index_children_not_exposed` | GSC не раскрывает дочерние URL карты сайта в индексе |
| `sitemap_indexed_count_deprecated` | Счётчик `indexed` в GSC устарел |
| `no_rows_for_window` | Bing не вернул строки статистики за окно; это отсутствие данных, а не ноль показов |
| `provider_returned_no_rows` | Поиск или список не вернул объект или строки |
| `crawl_stats_six_month_window` | Статистика обхода Bing всегда покрывает шестимесячное дневное окно |
| `never_crawled` | Сентинел Bing `Date(-62135596800000)` означает, что URL никогда не обходился |
| `client_side_date_filter` | Yandex сбросил оконный запрос событий; полный ряд отфильтрован локально |
| `crux_period_missing` | CrUX не вернул `collectionPeriod`; использована двухдневная эвристика |
| `crux_history_gaps` | CrUX вернул периоды без подходящих значений p75 |
| `crux_url_normalized` | CrUX нормализовал запрошенный URL |
| `psi_audits_cap` | Список аудитов Lighthouse ограничен 100 строками |
| `indexnow_accepted_pending` | IndexNow вернул `202`; движок ещё должен проверить ключ |
| `recrawl_quota_exceeded` | Переобход Yandex получил `429`; остаток URL в `not_attempted` |
| `no_per_url_index_count` | Провайдер не даёт счётчик проиндексированных по URL; `indexed_total` равен `null` |
| `bing_no_per_url_index_status` | Bing `GetUrlInfo` сообщает состояние обхода, а не вердикт индексации |
| `yandex_no_per_url_index_status` | Yandex не даёт вердикт индексации по URL |
| `indexnow_no_status_api` | У IndexNow нет API статуса; `200` означает «принято» |
| `site_scan_no_api` | У Bing Site Scan нет публичного API; движок его не автоматизирует |
| `gsc_indexed_count_deprecated` | Агрегат GSC `contents[].indexed` устарел |
| `bing_quota_reset_undocumented` | Bing не публикует сброс месячной квоты отправки |
| `quota_exhausted` | У запуска не осталось квоты провайдера или локального лимита; ничего не отправлено |
| `write_secret_missing` | `LV24_SEO_WRITE_SECRET` отсутствует, применение будет отклонено |
| `token_expiring` | Срок действия учётных данных близок к концу |
| `paid_provider` | Строка пришла из платного адаптера |
| `partial_response` | Провайдер вернул неполный ответ |

## Глубина чтения в 0.11.0

**GSC.** `gsc inspect --url ABS [--language en-US]` отображает полный `indexStatusResult` (`verdict`, `coverageState`, `robotsTxtState`, `indexingState`, `lastCrawlTime`, `pageFetchState`, `googleCanonical`, `userCanonical`, `crawledAs`, `sitemap[]`, `referringUrls[]`), `richResultsResult` и `inspectionResultLink`. Это отчёт о последнем обходе, а не живой тест: один URL за вызов, 2 000/день на сайт, 600/мин. `gsc sitemaps` и `gsc sitemap --path` отображают тип, признак индекса, ошибки, предупреждения и `contents[]`; устаревший `indexed` помечается, дочерние URL индекса не раскрываются, отправка/удаление остаются `WRITE_DISABLED`. `gsc query` принимает `--type`, повторяемые `--filter`/`--filter-list`, `--data-state`, `--aggregation`, `--search-appearance` и `--branded`; ответы добавляют `responseAggregationType` и `metadata` о неполных данных. Пределы 25 тыс. строк на страницу и 50 тыс. строк/день/сайт/тип не изменились.

**Yandex.** `yandex indexing --date-from/--date-to` объединяет appeared/removed события с HTTP-рядами индексации; сброс соединения на окне дат повторяется без окна с `client_side_date_filter`. `yandex samples --kind indexing|events` листает примеры по 100 строк с честными `total`/`truncated`. `yandex sitemaps` читает id, URL, ошибки, детей и источники; добавление/удаление не реализовано. `yandex history --kind sqi|in-search|queries|query` читает SQI, страницы в поиске, все запросы и ряды одного запроса. `yandex queue` читает задачи переобхода. `yandex recrawl` планирует и применяет один POST на URL, с ограничением по остатку квоты; `202` даёт `task_id`/`quota_remainder`, `409` — `already_queued`, `429` оставляет остаток в `not_attempted`.

**Bing.** `bing pages`, `bing traffic`, `bing crawl` и `bing joins` — только чтение; пустое окно даёт `no_rows_for_window`, а `bing crawl` всегда несёт `crawl_stats_six_month_window`. `bing urlinfo` читает `GetUrlInfo`; сентинел `Date(-62135596800000)` отображается в `null` и `never_crawled`. `bing children` листает не более 10 страниц и помечает полную последнюю страницу `truncated` с `children_page_cap`. `bing users` читает роли без вывода делегированных кодов; `bing sites` читает сайты аккаунта. `bing joins --query|--page` выбирает одну из трёх связок и возвращает компактную строку.

**Metrika.** Группа `metrika` (`pages`, `goals`, `queries`, `devices`, `countries`, `engagement`, `bytime`) только для чтения и всегда органическая (`ym:s:lastTrafficSource=='organic'`, `meta.organic_only: true`). `stats` и `report weekly` показывают `organic_visits`/`organic_users` и `all_visits`/`all_users` раздельно. `metrika goals` читает id из `providers.yandex_metrika.goals`, при желании по `page` или `source`; пустой список предупреждает без вызова, больше пяти целей обрезаются по лимиту 20 метрик. Поля сэмплирования (`sample_share`, `sample_size`, `sample_space`, `data_lag`, `contains_sensitive_data`, `total_rows_rounded`) переносятся в meta и limitations; точным считается только `sampled=false`. `data_age_days` относится к текущему окну.

**CrUX и PSI.** `cwv history (--url | --origin) [--device] [--weeks 1..40]` читает недельные p75-периоды с `first_date`/`last_date`; пропуски — `crux_history_gaps`, короткая история — `crux_history_short`. `cwv audits` возвращает до 100 аудитов Lighthouse с оценкой, отображаемым значением, описанием без HTML и экономией; `runtimeError`, CAPTCHA и другой `finalUrl` — предупреждения/ограничения, а не чистый запуск. `collectionPeriod` определяет `data_age_days`; двухдневная эвристика — только запасной вариант с `crux_period_missing`, нормализация URL даёт `crux_url_normalized`.

**IndexNow.** Ключ `[A-Za-z0-9-]{8,128}` проверяется до планирования; `keyLocation` на том же хосте ограничивает каталог. `200` — accepted, `202` — accepted-pending, `400` — формат, `403` — отсутствующий/несовпадающий файл ключа с точным URL, `422` — несоответствие хоста/ключа, `429` — квота/спам. Ключ никогда не выводится.

## Автоматизация индексации

`indexing status|run|history` ведёт одну локальную очередь на провайдера и URL (`indexing_state`, схема v5) и планирует отправки и проверки в пределах свежих квот. `indexing run` по умолчанию читает sitemap проекта (корень плюс пять дочерних документов, 10 000 URL) и объединяет явные `--url`; чужие хосты пропускаются, каждый лимит отражается.

| Провайдер | Отправка | Источник квоты | Проверка индекса по URL | Честные ограничения |
|---|---|---|---|---|
| Bing | `SubmitUrlbatch`, 500 URL за вызов | `GetUrlSubmissionQuota`: `daily_remaining` / `monthly_remaining` (остаток, не всего) | `GetUrlInfo` даёт только `http_status` и `last_crawled_date` | `bing_no_per_url_index_status`, `no_per_url_index_count`, `site_scan_no_api`, `bing_quota_reset_undocumented` |
| Yandex | `recrawl/queue`, один URL за запрос | `recrawl/quota`: `daily_quota` / `quota_remainder` | нет | `yandex_no_per_url_index_status`, `no_per_url_index_count`, `one_url_per_call` |
| IndexNow | один POST, максимум 10 000 URL | локальный счётчик UTC-дня, ограничен `[indexing].indexnow_daily_limit` (по умолчанию 1 000) | нет | `indexnow_no_status_api`, `no_per_url_index_count`; `200` — принято, не проиндексировано |
| GSC | не используется для отправки | локальный счётчик UTC-дня, ограничен `[indexing].gsc_inspect_daily_limit` (по умолчанию 2 000) | URL Inspection: `PASS` / `Submitted and indexed` → `indexed`; `NEUTRAL` / `FAIL` → `not_indexed`; остальное `unknown` | `gsc_indexed_count_deprecated` для отдельного агрегата sitemap |

Приоритет: сначала URL, которые ещё не отправляли; затем URL, у которых sitemap `lastmod` новее `last_submitted_at`; затем URL, у которых `last_checked_at` старше `check_interval_days`. URL, отправленный позже своего `lastmod`, пропускается без `--force`. Без `--allow-write` команда только проверяет и планирует; с ним движок заново читает квоты, проверяет хеш плана, расходует внутренний confirm-токен и пишет одну строку `indexing_runs` на провайдера. Повторное применение того же confirm-токена возвращает `skipped`/`duplicate` и не добавляет запись очереди или `indexing_runs`.

Счётчики индексации честные: только GSC URL Inspection даёт вердикт по URL. Агрегат GSC `contents[].indexed` отдаётся отдельно как `indexed_total` и всегда помечается `gsc_indexed_count_deprecated`. Bing, Яндекс и IndexNow возвращают `indexed_total: null` с `no_per_url_index_count`; ноль никогда не выдаётся за «всё проиндексировано». У Bing Site Scan нет публичного API (`site_scan_no_api`).

Плановой отправке нужны `[indexing] enabled = true` **и** `LV24_SEO_WRITE_SECRET` в окружении, из которого планировщик запускает задание. Сгенерированная команда `lv24-seo-indexing` содержит `--allow-write`, но никогда — секрет; `indexing status` показывает `write_secret_present` и `write_secret_missing` до того, как следующее применение упадёт с `WRITE_DISABLED`. См. [Автоматизация и доставка](/ru/automation/).

17 ноября 2026 `indexing status --live` для `lv24.by` показал Bing 99 дневных / 1399 месячных, Яндекс 150, GSC 0/2000, IndexNow 0/1000 и `write_secret_present: true`. Первый запуск отправил 5 URL в Bing и 5 в IndexNow и проверил 15 URL GSC (3 проиндексированы); POST Яндекса вернул HTTP 504 на стороне провайдера, ежедневное задание повторит попытку.

## Область карты сайта

`<loc>` карты сайта загружается, только когда его origin в области видимости: origin стартовой карты
сайта плюс конечный origin каждого реально прочитанного документа. Поэтому редирект на CDN-зеркало
остаётся в области, а loc на посторонний хост — нет. Отклонённые loc отбрасываются и один раз
сообщаются как `off_origin_loc`, поэтому читатель без внешнего ограниченного fetcher всё равно не
перейдёт по карте сайта на другой сайт. Та же проверка origin применяется к дочерним картам сайта в
индексе.

## Никакого скрейпинга SERP

Инструмент никогда не скрейпит страницы результатов Google или Yandex, не обходит CAPTCHA и не автоматизирует карточку Yandex Business или ответы на отзывы через браузерную сессию. Данные позиций и запросов приходят из API GSC и Yandex Webmaster. Если провайдер не раскрывает метрику, она остаётся неизвестной.

Опциональные платные адаптеры работают со своим ключом и выключены по умолчанию. Они обязаны использовать тот же конверт результата и помечать строки `paid_provider`; путь по умолчанию от них не зависит. Данные провайдеров не перепродаются и не публикуются повторно: отчёты генерируются локально для владельца сайта.

## Окна с учётом часового пояса

`report.timezone` — это IANA-зона (по умолчанию `Europe/Minsk`), используемая для окон отчёта и `stats`, окон MCP по умолчанию и локальных границ дня. Данные провайдеров остаются привязанными к датам и не конвертируются. Неверная зона отклоняется при валидации конфигурации с `CONFIG_INVALID`; неподдерживаемое значение никогда не подменяется молча.

Генераторы расписаний применяют ту же зону там, где бэкенд это поддерживает. Cron зависит от `CRON_TZ`, systemd записывает зону в `OnCalendar`, а XML Task Scheduler несёт фиксированное смещение с предупреждением о DST. См. [Автоматизация и доставка](/ru/automation/).

Source: `_source/engine-data-sources.md`, `_source/engine-cli.md`, `_source/engine-config.md`, `_source/engine-auth.md`, `_source/engine-auth-google.md`, `_source/engine-auth-yandex.md`, `_source/engine-releases-0.14.0.md`, `_source/engine-releases-0.13.1.md`, `_source/engine-releases-0.13.0.md`, `_source/engine-releases-0.12.2.md`, `_source/engine-releases-0.12.0.md`, `_source/engine-releases-0.11.0.md`, `_source/engine-releases-0.10.0.md`, `_source/engine-releases-0.5.3.md`.
