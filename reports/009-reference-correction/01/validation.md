# Независимый прогон исправления Д4.12

Статус: **PASSED** — обязательные unit, весь e2e и сборка выполнены на текущих файлах; тесты реально обнаружены и исполнены. Результат подтверждает только перечисленные проверки.

- План: `plans/004-match-approved-reference.md`.
- Рабочая папка: `C:/Users/Windows/Desktop/Библиотека проектов ГЧП`.
- base_ref и текущий HEAD: `dd9de7ff0833c5589a0b1200f70feb79a13a3bcc`.
- Время: 14.12.2026, Europe/Moscow (+03:00); unit старт 17:06:37, свежие QA-снимки 17:07:15–26, сборка/проверка различий после e2e, отчёт составлен около 17:09.
- Прочитаны AGENTS.md, GOAL.md, STATUS.md, README.md, WORKFLOW.md, инструкция роли, план, implementation.md, tests.md и coordinator-visual.md.
- Runner не менял приложение, тесты, настройки, зависимости и чужую документацию; записал отчёт, логи, SHA-256 и обычные артефакты команд. Пакеты не устанавливались, commit/push не выполнялись.

## Команды и итоги

Команды сверены с README.md и существующими `package.json` scripts `test:unit`, `test:e2e`, `build`. Последовательность: unit → свой Vite/HTTP → полный e2e → build → diff-check → остановка собственного сервера.

| Проверка | Точная команда | Exit code | Фактический результат | Полный лог |
| --- | --- | ---: | --- | --- |
| Логика | `node node_modules/vitest/vitest.mjs run` | 0 | 2 test files passed; **17 passed, 0 failed, 0 skipped**, 415 ms | `unit.log` |
| Свой сервер | `node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5175 --strictPort` | 0 при завершении | Vite 8.3.4 ready in 345 ms; session39022 | `server.log` (наблюдаемый вывод терминала без управляющих символов) |
| Готовность HTTP | `node --input-type=module -e "const r=await fetch('http://127.0.0.1:5175'); console.log('Own Vite HTTP:',r.status); if(!r.ok)process.exit(1);"` | 0 | HTTP200 | `http-ready.log` |
| Все браузерные тесты | `$env:PLAYWRIGHT_CHANNEL='msedge'; node node_modules/@playwright/test/cli.js test --config .local/d4-12-playwright-external.config.mjs` | 0 | **13 passed, 0 failed, 0 skipped**, 23.0 s, 2 workers; реально выполнены все13 | `e2e.log` |
| Сборка | `node node_modules/vite/bin/vite.js build` | 0 | Vite8.3.4, 7 modules transformed, built in229ms | `build.log` |
| Различия | `git diff --check` | 0 | Ошибок пробелов нет | `diff-check.log` |
| Остановка HTTP | `node --input-type=module -e "try{await fetch('http://127.0.0.1:5175'); console.error('Own Vite unexpectedly alive'); process.exitCode=1;}catch(e){console.log('Own Vite stopped:', e.cause?.code || e.message); if(e.cause?.code!=='ECONNREFUSED')process.exitCode=1;}"` | 0 | ECONNREFUSED: собственный Vite остановлен | `http-stopped.log` |

Тестовых/сборочных ошибок нет; фрагмент ошибки отсутствует. Неблокирующие сообщения: `The 'NO_COLOR' env is ignored due to the 'FORCE_COLOR' env being set` (e2e) и `LF will be replaced by CRLF` (diff-check). Полные выводы лежат в указанных логах внутри этой папки. Для записи вывода использован PowerShell `2>&1 | Tee-Object -FilePath <лог>`, затем сохранён `$LASTEXITCODE`, дописана строка `EXIT_CODE` и возвращён тот же exit code.

## Воспроизводимость браузерного запуска

Известная проблема прошлого окружения: Chromium-1248 давал `spawn UNKNOWN`. Здесь этот старый Chromium не запускался; установленный Edge реально выполнил весь набор. Название проекта Playwright остаётся `chromium`, browser channel — `msedge`.

Чужие серверы5173/5174 не останавливались. Runner запустил собственный5175, дождался HTTP200 и после проверок отправил только своей session39022 `q` + Enter: итоговый exit0. Отдельная HTTP-проверка подтвердила ECONNREFUSED.

Основной `playwright.config.js` не менялся. Уже подготовленные координатором игнорируемые временные конфиги runner прочитал, сохранил их SHA-256, не редактировал. Первый импортирует основной конфиг и сохраняет projects/reporter/tests/trace; абсолютные testDir/outputDir/cwd разрешают перенос конфига в `.local`:

```js
// .local/d4-12-playwright.config.mjs
import config from '../playwright.config.js';
import { fileURLToPath } from 'node:url';
const url = 'http://127.0.0.1:5175';
export default {
  ...config,
  testDir: fileURLToPath(new URL('../tests/e2e/', import.meta.url)),
  outputDir: fileURLToPath(new URL('../test-results/', import.meta.url)),
  use: { ...config.use, baseURL: url },
  webServer: {
    ...config.webServer,
    cwd: fileURLToPath(new URL('../', import.meta.url)),
    command: 'node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5175 --strictPort',
    url,
  },
};
// .local/d4-12-playwright-external.config.mjs
import config from './d4-12-playwright.config.mjs';
export default { ...config, webServer: undefined };
```

`webServer:undefined` отключает лишь автоматическое управление Vite, которое ранее зависало при teardown на Windows. Для воспроизведения запустить указанный Vite отдельным терминалом и затем e2e-команду из таблицы; после тестов завершить именно свой сервер. Набор тестов и ожидания этим не меняются.

## Покрытие и артефакты

- Unit: SHA-256 оригинала/публичного PNG, девять канонических территорий и замкнутые непрямоугольные контуры/внутренние точки, порядок, недопустимая геометрия; прежняя логика каталога.
- E2e: настоящие mouse-клики по девяти внутренним точкам рисунка и фону, повторное снятие, Enter/Space и фокус, карта/список, совместные фильтры, пустой результат и оба сброса.
- Недоступные JSON геометрии и PNG проверены отдельно; сохранены отсутствие локальных данных, поля проекта, фото/заглушки, неизвестные URL, реальные прямые ссылки и reload.
- 1536×1024: проверены целевые метрики баннера/карты/фильтров/начала карточек и горизонтальная сетка; 390×844: один столбец, доступный выбор карты, отсутствие горизонтального переполнения каталога/проекта.
- Во всех e2e ожидается отсутствие `pageerror`.

Созданы свежие `screenshots/catalog-top-1536.png`, `catalog-1536.png`, `catalog-top-390.png`, `catalog-390.png`, `detail-1536.png`, `detail-390.png` (17:07:15–26). Перед QA-снимками каталог прокручивает все реальные фото и ждёт `complete && naturalWidth > 0`, возвращается наверх; фото проекта также дожидается загрузки. Снимки содержат локальные материалы и игнорируются Git. `implementation-*.png` в этой папке относятся к более раннему smoke исполнителя, не выдаются за результат нового e2e.

Хеши всех файлов src/tests, публичных карт и design assets, геометрии, extraction-script, основных/временных конфигов, package.json/lock записаны в `source-sha256.txt`. Исходник `design/d4-12/site-mockup.png` и `public/maps/approved-reference.png` имеют одинаковый SHA-256: `562585edea336b7ff87af9a36bb2720941b40ebedfd0de1ab4b674c5f75db158`. Локальные банковские данные не копируются в отчёт. Генератор геометрии повторно не запускался: он перезаписывает asset, что выходит за права runner; unit реально проверил текущий результат.

Самостоятельный визуальный просмотр свежих снимков выполняет координатор по V1/V3 и фиксирует в `coordinator-visual.md`; наличие автоматических снимков само по себе не подтверждает художественное соответствие. Прежняя запись координатора уже прочитана, свежие снимки ему переданы для повторного просмотра. Пользовательская ручная приёмка ещё не проводилась.

## Состав рабочей папки

На момент проверки staged-файлов нет. Ниже список tracked modified и untracked; это фиксация общей рабочей папки, не указание включать все перечисленное в commit. Посторонние документы runner не менял.
```text
 M AGENTS.md
 M GOAL.md
 M README.md
 M STATUS.md
 M src/main.js
 M src/map.js
 M src/style.css
 M tests/e2e/design.spec.js
 M tests/e2e/scaffold.spec.js
 M tests/unit/map.test.js
?? WORKFLOW.md
?? plans/004-match-approved-reference.md
?? public/maps/approved-reference.png
?? public/maps/reference-geometry.json
?? reports/006-workflow/validation.md
?? reports/009-reference-correction/01/coordinator-visual.md
?? reports/009-reference-correction/01/implementation.md
?? reports/009-reference-correction/01/initial-status.txt
?? reports/009-reference-correction/01/source-sha256.txt
?? reports/009-reference-correction/01/tests.md
?? reports/009-reference-correction/01/validation.md
?? scripts/extract-reference-map.py
```

Игнорируемые `.local/`, `public/local-data/`, логи, screenshots, dist и test-results остаются вне этого списка. Невыполненных обязательных автоматических команд нет. Другие браузеры и физический телефон не проверялись. Полная визуальная приёмка и независимый аудит — отдельные этапы, не подменяемые этим PASSED.

По выполненным автоматическим проверкам этап готов к независимому аудиту; окончательный сигнал готовности к GitHub даёт координатор после сравнения свежих снимков и проверки состава изменений. Короткий сценарий ручной приёмки: открыть каталог на1536/390, сравнить рисунок/дугу/масштаб с исходником, выбрать малый регион мышью и клавиатурой, совместить три фильтра, сбросить пустую выборку, открыть проект и перезагрузить прямую ссылку.

## Проверка после нормализации EOF — 17:14 +03:00

Перед финальной подготовкой координатор обнаружил лишнюю пустую строку EOF в новом `scripts/extract-reference-map.py` (он был untracked при первом `git diff --check`). Исполнитель удалил только эту пустую строку. Runner прочитал `git diff -- scripts/extract-reference-map.py`: exit0, единственный hunk удаляет пустую последнюю строку; `git diff --numstat -- scripts/extract-reference-map.py`: exit0, **0 добавлено / 1 удалено**. Это сравнение рабочей копии с уже staged-версией скрипта, не изменение алгоритма.

SHA-256 скрипта обновлён в `source-sha256.txt`: `5f1e834d578f938b73afec6353cead717a9af3e16deb681a353254353d140d73` → `8c9533d62c85aa67d3286366aa8ca6e13439f9c04139c6a93328cc032df4941b`.

Повторная сверка всех записанных SHA-256 показала: src, tests, оба PNG, геометрия, GeoJSON, конфиги, package/lock без изменений. Дополнительно изменилась документация `public/maps/README.md`: старый записанный hash `a528695a087a371d306d6a85fc5e52874713aa71872846a677d8ab8b1959c06e`, текущий `49f03596ac24ce2dbe8ef94e1914e6d6d2b038b12d611d8890d5aca09fd35ea2`. Проверен `git diff HEAD -- public/maps/README.md`, exit0: добавлено описание текущей иллюстрации и происхождения геометрии, код не меняется. По дополнительному поручению координатора hash README также обновлён в source-sha256.txt: это документированное изменение после прогона, поясняющее, что текущий UI использует исходный PNG/контуры, а прежний GeoJSON сохранён как история.

Итог **PASSED** для выполненных 17 unit, 13 e2e и сборки сохраняет актуальность: файлы приложения, тестов, assets и конфигов не изменились, удалённая пустая строка Python не меняет поведения. Полный прогон без основания не повторялся. Extraction-script не запускался, геометрия не перегенерировалась. После restage координатор отдельно проверяет `git diff --cached --check`; runner не выполнял Git mutations и не приписывает себе будущий результат этой команды.
