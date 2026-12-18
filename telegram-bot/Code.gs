/**
 * Telegram-бот для Задачи 2 тестового задания LENIVINS.AI.
 *
 * Что делает:
 *   — принимает в Telegram сообщения с email (например, test@example.com);
 *   — сохраняет каждый email на лист «Задача 2» этой же Google Таблицы;
 *   — отвечает пользователю подтверждением.
 *
 * Как подключить (подробно — в telegram-bot/README.md):
 *   1. Вставьте токен от @BotFather в BOT_TOKEN ниже.
 *   2. Сохраните проект (💾) и один раз запустите функцию setup().
 *   3. Разрешите доступ. Готово: дальше бот опрашивает Telegram раз в минуту
 *      автоматически, без участия компьютера.
 *
 * Скрипт работает и как отдельный проект (созданный на script.google.com),
 * и как привязанный к таблице: таблица в любом случае находится по
 * SPREADSHEET_ID ниже (ID из адреса таблицы между /d/ и /edit).
 */

var CONFIG = {
  // Токен, который выдаёт @BotFather после команды /newbot.
  // Пример: '1234567890:AAH...'
  BOT_TOKEN: 'ВСТАВЬТЕ_СЮДА_ТОКЕН_ОТ_BOTFATHER',
  // ID Google Таблицы, в которую бот пишет email.
  SPREADSHEET_ID: '1YS6Jgr2ut0Ce88qeI11sL_AkvCchB25lI8zYgqO_GPU',
  // Название листа для записей.
  SHEET_NAME: 'Задача 2'
};

var PROP_OFFSET = 'telegram_offset';

/* =========================================================
   Запуск и настройка (запустить ОДИН раз вручную)
   ========================================================= */
function setup() {
  getToken_();
  var ss = getSpreadsheet_();

  // 1. Создаём лист «Задача 2» с шапкой, если его ещё нет.
  createSheet_(ss);

  // 2. Снимаем webhook (если был) и пропускаем старые сообщения,
  //    чтобы бот обрабатывал только новые.
  telegram_('deleteWebhook', { drop_pending_updates: false });
  var last = telegram_('getUpdates', { offset: -1, timeout: 0, limit: 1 });
  var offset = 0;
  if (last && last.ok && last.result && last.result.length) {
    offset = last.result[last.result.length - 1].update_id + 1;
  }
  PropertiesService.getScriptProperties().setProperty(PROP_OFFSET, String(offset));

  // 3. Удаляем старые триггеры этого скрипта и создаём новый: раз в минуту.
  ScriptApp.getProjectTriggers().forEach(function (trigger) {
    if (trigger.getHandlerFunction() === 'pollTelegram') ScriptApp.deleteTrigger(trigger);
  });
  ScriptApp.newTrigger('pollTelegram').timeBased().everyMinutes(1).create();

  Logger.log('✅ Готово. Лист «' + CONFIG.SHEET_NAME + '» создан, бот опрашивает Telegram каждую минуту.');
  Logger.log('Напишите боту любое сообщение с email — оно появится в таблице.');
}

/* =========================================================
   Опрос Telegram (запускается триггером каждую минуту)
   ========================================================= */
function pollTelegram() {
  var token = getToken_();
  var props = PropertiesService.getScriptProperties();
  var offset = Number(props.getProperty(PROP_OFFSET) || '0');

  var url = 'https://api.telegram.org/bot' + token + '/getUpdates' +
    '?timeout=0&offset=' + offset +
    '&allowed_updates=' + encodeURIComponent('["message"]');

  var response = UrlFetchApp.fetch(url, { muteHttpExceptions: true });
  var data;
  try {
    data = JSON.parse(response.getContentText());
  } catch (err) {
    Logger.log('Некорректный ответ Telegram: ' + response.getContentText());
    return;
  }
  if (!data.ok) {
    Logger.log('Ошибка Telegram API: ' + response.getContentText());
    return;
  }

  var nextOffset = offset;
  (data.result || []).forEach(function (update) {
    nextOffset = Math.max(nextOffset, update.update_id + 1);
    try {
      if (update.message) handleMessage_(update.message);
    } catch (err) {
      Logger.log('Ошибка обработки сообщения: ' + err);
    }
  });

  if (nextOffset !== offset) props.setProperty(PROP_OFFSET, String(nextOffset));
}

/* =========================================================
   Обработка сообщения
   ========================================================= */
function handleMessage_(msg) {
  if (!msg || !msg.chat) return;
  var chatId = msg.chat.id;
  var text = String(msg.text || '').trim();

  if (!text) {
    sendMessage_(chatId, 'Пришлите email текстом — например, name@example.com');
    return;
  }

  if (/^\/start(\s|$|@)/i.test(text) || /^\/help(\s|$|@)/i.test(text)) {
    sendMessage_(chatId,
      'Привет! Это бот NovaSkill. Пришлите любой email — например, name@example.com — ' +
      'и я сохраню его в Google Таблицу (лист «' + CONFIG.SHEET_NAME + '»).');
    return;
  }

  var found = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || [];
  if (!found.length) {
    sendMessage_(chatId, 'Не нашёл email в сообщении. Пришлите адрес в формате name@example.com.');
    return;
  }

  // Оставляем уникальные адреса в нижнем регистре.
  var emails = [];
  var seen = {};
  found.forEach(function (raw) {
    var email = raw.toLowerCase();
    if (!seen[email]) { seen[email] = true; emails.push(email); }
  });

  var sheet = getSheet_();
  var ss = getSpreadsheet_();
  var timezone = ss.getSpreadsheetTimeZone() || 'Europe/Moscow';
  var when = Utilities.formatDate(new Date(), timezone, 'dd.MM.yyyy HH:mm:ss');
  var from = formatSender_(msg);

  emails.forEach(function (email) {
    sheet.appendRow([when, email, from, String(chatId), text]);
  });

  if (emails.length === 1) {
    sendMessage_(chatId, '✅ Email ' + emails[0] + ' сохранён в таблицу.');
  } else {
    sendMessage_(chatId, '✅ Сохранено адресов: ' + emails.length + ' — ' + emails.join(', '));
  }
}

function formatSender_(msg) {
  var from = msg.from || {};
  if (from.username) return '@' + from.username;
  var name = [from.first_name, from.last_name].filter(Boolean).join(' ').trim();
  return name || 'Без имени';
}

/* =========================================================
   Лист «Задача 2»
   ========================================================= */
function getSpreadsheet_() {
  // Если скрипт привязан к таблице — берём её; если это отдельный проект —
  // открываем таблицу по ID из CONFIG.SPREADSHEET_ID.
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) return active;
  if (!CONFIG.SPREADSHEET_ID) {
    throw new Error('Укажите SPREADSHEET_ID таблицы в CONFIG (ID из её ссылки между /d/ и /edit).');
  }
  return SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
}

function getSheet_() {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(CONFIG.SHEET_NAME);
  return sheet || createSheet_(ss);
}

function createSheet_(ss) {
  ss = ss || getSpreadsheet_();
  var sheet = ss.getSheetByName(CONFIG.SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(CONFIG.SHEET_NAME);

  // Шапка создаётся, только если лист пустой.
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(['Дата и время', 'Email', 'Отправитель в Telegram', 'Chat ID', 'Исходное сообщение']);
    sheet.getRange('A1:E1')
      .setFontWeight('bold')
      .setBackground('#0F1A24')
      .setFontColor('#FFFFFF');
    sheet.setFrozenRows(1);
    sheet.setColumnWidth(1, 170);
    sheet.setColumnWidth(2, 230);
    sheet.setColumnWidth(3, 190);
    sheet.setColumnWidth(4, 120);
    sheet.setColumnWidth(5, 340);
  }
  return sheet;
}

/* =========================================================
   Вспомогательные функции Telegram Bot API
   ========================================================= */
function telegram_(method, payload) {
  var token = getToken_();
  var response = UrlFetchApp.fetch('https://api.telegram.org/bot' + token + '/' + method, {
    method: 'post',
    contentType: 'application/json',
    payload: JSON.stringify(payload || {}),
    muteHttpExceptions: true
  });
  try {
    return JSON.parse(response.getContentText());
  } catch (err) {
    return { ok: false, description: response.getContentText() };
  }
}

function sendMessage_(chatId, text) {
  return telegram_('sendMessage', {
    chat_id: chatId,
    text: text,
    disable_web_page_preview: true
  });
}

function getToken_() {
  var token = String(CONFIG.BOT_TOKEN || '').trim();
  if (!token || token.indexOf('ВСТАВЬТЕ') !== -1) {
    throw new Error('Сначала вставьте токен от @BotFather в переменную BOT_TOKEN (вверху файла).');
  }
  return token;
}
