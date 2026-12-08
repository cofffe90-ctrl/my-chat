const SUPABASE_URL = 'https://dqhdhodpbylhdxsaycbu.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_1tDzjfbvBbIcgvmyWG7hQA_9ApoTLei';
const VAPID_PUBLIC_KEY = 'BH6fkK-6eCAlcsv9XUnw1q3GW_H2wHXSINMmtRdk0BfDiIsUZC5nb69cHhwmTuKvR1SuED9WtUI9F7UxVAobWVQ';

if (typeof supabase === 'undefined') {
  console.error('❌ Supabase не загружен! Добавь <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script> перед app.js');
}
const db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let myProfile = JSON.parse(localStorage.getItem('airnet_profile_v1'));
let currentChatId = 'global';
let lastMessageId = 0;
let statusInterval = null;

// ================= УВЕДОМЛЕНИЯ =================
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  return Uint8Array.from([...rawData].map(char => char.charCodeAt(0)));
}

window.enableNotifications = async function() {
  if (!myProfile) { alert('Профиль ещё не загружен. Подожди секунду.'); return; }
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    alert('Твой браузер не поддерживает уведомления.');
    return;
  }
  try {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      alert('Ты запретил уведомления. Разреши их в настройках сайта.');
      return;
    }
    const registration = await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
    });
    await db.from('push_subscriptions').insert([{
      user_id: myProfile.id,
      subscription: subscription.toJSON()
    }]);
    const checkBox = document.getElementById('check-notify');
    if (checkBox) checkBox.classList.add('active');
    alert('Уведомления включены!');
  } catch (e) {
    console.error(e);
    alert('Ошибка: ' + e.message);
  }
};

// ================= ОФОРМЛЕНИЕ =================
window.applyTheme = function(theme, customColor) {
  const root = document.documentElement;
  document.body.classList.remove('dark-theme');
  document.querySelectorAll('.snowflake').forEach(el => el.remove());

  const setActive = (id, active) => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('active', active);
  };

  if (theme === 'winter') {
    root.style.setProperty('--accent', '#a0d8ef');
    root.style.setProperty('--accent-light', '#e0f2fe');
    setActive('check-winter', true);
    setActive('check-day', false);
    setActive('check-personal', false);
    setActive('check-dark', false);
    startSnow(30);
  } else if (theme === 'day') {
    const dayColors = ['#f7b731', '#eb3b5a', '#4b7bec', '#20bf6b', '#fd79a8', '#a29bfe'];
    const color = dayColors[new Date().getDate() % dayColors.length];
    root.style.setProperty('--accent', color);
    root.style.setProperty('--accent-light', color + '33');
    setActive('check-winter', false);
    setActive('check-day', true);
    setActive('check-personal', false);
    setActive('check-dark', false);
  } else if (theme === 'personal') {
    const color = customColor || '#007bff';
    root.style.setProperty('--accent', color);
    root.style.setProperty('--accent-light', color + '33');
    setActive('check-winter', false);
    setActive('check-day', false);
    setActive('check-personal', true);
    setActive('check-dark', false);
  } else if (theme === 'dark') {
    document.body.classList.add('dark-theme');
    setActive('check-winter', false);
    setActive('check-day', false);
    setActive('check-personal', false);
    setActive('check-dark', true);
  }
  localStorage.setItem('airnet_theme', theme);
  if (customColor) localStorage.setItem('airnet_custom_color', customColor);
};

window.startSnow = function(count) {
  for (let i = 0; i < count; i++) {
    const snowflake = document.createElement('div');
    snowflake.classList.add('snowflake');
    snowflake.innerText = '❄';
    snowflake.style.left = (i * (100 / count)) + 'vw';
    const duration = Math.random() * 5 + 5;
    snowflake.style.animationDuration = duration + 's';
    const delay = Math.random() * 10;
    snowflake.style.animationDelay = delay + 's';
    snowflake.style.fontSize = (Math.random() * 6 + 8) + 'px';
    document.body.appendChild(snowflake);
  }
};

window.setTheme = function(theme) {
  applyTheme(theme, localStorage.getItem('airnet_custom_color'));
  if (theme === 'personal') openColorPicker();
};

window.openColorPicker = function() {
  const modal = document.getElementById('color-picker-modal');
  if (!modal) return;
  modal.classList.add('show');
  const currentColor = localStorage.getItem('airnet_custom_color') || '#007bff';
  const input = document.getElementById('custom-color');
  if (input) input.value = currentColor;
};

window.closeColorPicker = function() {
  const modal = document.getElementById('color-picker-modal');
  if (modal) modal.classList.remove('show');
};

const customColorEl = document.getElementById('custom-color');
if (customColorEl) {
  customColorEl.addEventListener('input', (e) => {
    const color = e.target.value;
    if (color === '#000000' || color === '#ffffff') return;
    applyTheme('personal', color);
  });
}

// Загрузка темы при старте
(function initTheme() {
  const savedTheme = localStorage.getItem('airnet_theme') || 'personal';
  const savedColor = localStorage.getItem('airnet_custom_color') || '#007bff';
  const root = document.documentElement;
  const setActive = (id, active) => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('active', active);
  };
  if (savedTheme === 'winter') {
    root.style.setProperty('--accent', '#a0d8ef');
    root.style.setProperty('--accent-light', '#e0f2fe');
    setActive('check-winter', true);
    startSnow(30);
  } else if (savedTheme === 'day') {
    const dayColors = ['#f7b731', '#eb3b5a', '#4b7bec', '#20bf6b', '#fd79a8', '#a29bfe'];
    const color = dayColors[new Date().getDate() % dayColors.length];
    root.style.setProperty('--accent', color);
    root.style.setProperty('--accent-light', color + '33');
    setActive('check-day', true);
  } else if (savedTheme === 'personal') {
    root.style.setProperty('--accent', savedColor);
    root.style.setProperty('--accent-light', savedColor + '33');
    setActive('check-personal', true);
  } else if (savedTheme === 'dark') {
    document.body.classList.add('dark-theme');
    setActive('check-dark', true);
  }
})();

// ================= ПРОФИЛЬ =================
async function initProfile() {
  if (!myProfile) {
    const randomId = Math.floor(1000 + Math.random() * 9000).toString();
    myProfile = { id: randomId, name: 'Аноним' };
    localStorage.setItem('airnet_profile_v1', JSON.stringify(myProfile));
  }
  const idEl = document.getElementById('profile-id');
  const nameEl = document.getElementById('profile-display-name');
  const nameInput = document.getElementById('profile-name-input');
  if (idEl) idEl.innerText = myProfile.id;
  if (nameEl) nameEl.innerText = myProfile.name;
  if (nameInput) nameInput.value = myProfile.name;

  const themeSection = document.querySelector('.theme-section');
  if (themeSection && !document.getElementById('notify-item')) {
    const divider = document.createElement('div');
    divider.className = 'divider';
    const notifyItem = document.createElement('div');
    notifyItem.id = 'notify-item';
    notifyItem.className = 'theme-item';
    notifyItem.onclick = window.enableNotifications;
    notifyItem.innerHTML = `
      <span>Уведомления</span>
      <div class="theme-checkbox" id="check-notify"></div>
    `;
    themeSection.parentNode.insertBefore(divider, themeSection.nextSibling);
    themeSection.parentNode.insertBefore(notifyItem, divider.nextSibling);
  }

  try {
    await db.from('profiles').upsert(
      { short_id: myProfile.id, username: myProfile.name, last_seen: new Date().toISOString() },
      { onConflict: 'short_id' }
    );
  } catch (e) {
    console.error('Ошибка upsert профиля:', e);
  }
  setInterval(updateLastSeen, 30000);
  updateLastSeen();
}

async function updateLastSeen() {
  if (!myProfile) return;
  try {
    await db.from('profiles').update({ last_seen: new Date().toISOString() }).eq('short_id', myProfile.id);
  } catch (e) {
    console.error('Ошибка updateLastSeen:', e);
  }
}

const saveNameBtn = document.getElementById('save-name-btn');
if (saveNameBtn) {
  saveNameBtn.addEventListener('click', async () => {
    const input = document.getElementById('profile-name-input');
    if (!input) return;
    const newName = input.value.trim();
    if (!newName) return;
    myProfile.name = newName;
    localStorage.setItem('airnet_profile_v1', JSON.stringify(myProfile));
    const nameEl = document.getElementById('profile-display-name');
    if (nameEl) nameEl.innerText = newName;
    try {
      await db.from('profiles').upsert(
        { short_id: myProfile.id, username: newName, last_seen: new Date().toISOString() },
        { onConflict: 'short_id' }
      );
    } catch (e) {
      console.error('Ошибка сохранения имени:', e);
    }
    alert('Имя сохранено!');
    if (currentChatId) loadMessages();
  });
}

// ================= НАВИГАЦИЯ =================
window.switchTab = function(tab) {
  const chatRoom = document.getElementById('screen-chat-room');
  const chatsScreen = document.getElementById('screen-chats');
  const profileScreen = document.getElementById('screen-profile');
  if (chatRoom.classList.contains('active')) chatRoom.classList.remove('active');
  if (tab === 'chats') {
    profileScreen.classList.remove('active');
    chatsScreen.classList.add('active');
  } else {
    chatsScreen.classList.remove('active');
    profileScreen.classList.add('active');
  }
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  const nav = document.getElementById(tab === 'chats' ? 'nav-chats' : 'nav-profile');
  if (nav) nav.classList.add('active');
};

window.openGlobalChat = async function() {
  currentChatId = 'global';
  const title = document.getElementById('chat-title-name');
  if (title) title.innerText = 'Общий чат';
  const status = document.getElementById('chat-status');
  if (status) status.innerText = '';
  document.getElementById('screen-chats').classList.remove('active');
  document.getElementById('screen-chat-room').classList.add('active');
  await markChatAsRead('global');
  await loadMessages();
};

window.openPersonalChat = async function(chatId, partnerName, partnerId) {
  currentChatId = chatId;
  const title = document.getElementById('chat-title-name');
  if (title) title.innerText = partnerName;
  document.getElementById('screen-chats').classList.remove('active');
  document.getElementById('screen-chat-room').classList.add('active');
  await markChatAsRead(chatId);
  await loadMessages();
  updateChatStatus(partnerId);
  clearInterval(statusInterval);
  statusInterval = setInterval(() => updateChatStatus(partnerId), 30000);
};

async function updateChatStatus(partnerId) {
  if (!partnerId) return;
  try {
    const { data } = await db.from('profiles').select('last_seen').eq('short_id', partnerId).single();
    const statusEl = document.getElementById('chat-status');
    if (!statusEl) return;
    if (data && data.last_seen) {
      const lastSeen = new Date(data.last_seen);
      const diffMin = Math.floor((new Date() - lastSeen) / 60000);
      let statusText = '';
      if (diffMin < 1) statusText = 'в сети';
      else if (diffMin < 60) statusText = `был(а) ${diffMin} мин. назад`;
      else if (diffMin < 1440) statusText = `был(а) ${Math.floor(diffMin / 60)} ч. назад`;
      else statusText = 'был(а) давно';
      statusEl.innerText = statusText;
    }
  } catch (e) {
    console.error('updateChatStatus:', e);
  }
}

// ================= СПИСОК ЧАТОВ =================
async function loadChatList() {
  const container = document.getElementById('chat-list-container');
  if (!container) return;
  if (!document.getElementById('global-chat-item')) {
    container.innerHTML = `
      <div class="chat-item" id="global-chat-item" onclick="openGlobalChat()">
        <div class="chat-avatar">💬</div>
        <div class="chat-info">
          <div class="chat-name">Общий чат</div>
          <div class="chat-preview">Кликни, чтобы открыть</div>
        </div>
        <div class="unread-badge" id="badge-global" style="display: none;">!</div>
      </div>
    `;
  }

  try {
    const { data } = await db.from('chats').select('*').or(`user1_id.eq.${myProfile.id},user2_id.eq.${myProfile.id}`);
    if (data) {
      for (let chat of data) {
        const partnerId = chat.user1_id === myProfile.id ? chat.user2_id : chat.user1_id;
        const { data: partnerProfile } = await db.from('profiles').select('username').eq('short_id', partnerId).single();
        const partnerName = partnerProfile ? partnerProfile.username : partnerId;

        let existingChatEl = document.querySelector(`[data-chat-id="${chat.id}"]`);
        if (!existingChatEl) {
          const chatEl = document.createElement('div');
          chatEl.className = 'chat-item swipeable';
          chatEl.dataset.chatId = chat.id;
          chatEl.innerHTML = `
            <div class="swipe-delete-bg">Удалить</div>
            <div class="chat-content" onclick="openPersonalChat(${chat.id}, '${partnerName}', '${partnerId}')">
              <div class="chat-avatar">👤</div>
              <div class="chat-info">
                <div class="chat-name">${partnerName}</div>
                <div class="chat-preview">ID: ${partnerId}</div>
              </div>
              <div class="unread-badge" id="badge-${chat.id}" style="display: none;">!</div>
            </div>
          `;
          setupSwipeToDelete(chatEl, chat.id, container);
          container.appendChild(chatEl);
          checkUnread(chat.id);
        } else {
          const nameEl = existingChatEl.querySelector('.chat-name');
          if (nameEl && nameEl.innerText !== partnerName) nameEl.innerText = partnerName;
        }
      }
    }
    checkUnread('global');
  } catch (e) {
    console.error('loadChatList:', e);
  }
}

async function checkUnread(chatId) {
  try {
    let query = db.from('messages').select('id').order('id', { ascending: false }).limit(1);
    if (chatId === 'global') query = query.is('chat_id', null);
    else query = query.eq('chat_id', chatId);
    const { data } = await query;
    if (data && data.length > 0) {
      const lastMsgId = data[0].id;
      const lastReadId = parseInt(localStorage.getItem(`last_read_id_${chatId}`) || 0);
      if (lastMsgId > lastReadId) {
        const badge = document.getElementById(`badge-${chatId}`);
        if (badge) badge.style.display = 'flex';
      }
    }
  } catch (e) {
    console.error('checkUnread:', e);
  }
}

function showUnreadBadge(chatId) {
  const badge = document.getElementById(`badge-${chatId}`);
  if (badge && badge.style.display === 'none') badge.style.display = 'flex';
}

async function markChatAsRead(chatId) {
  try {
    let query = db.from('messages').select('id').order('id', { ascending: false }).limit(1);
    if (chatId === 'global') query = query.is('chat_id', null);
    else query = query.eq('chat_id', chatId);
    const { data } = await query;
    if (data && data.length > 0) {
      localStorage.setItem(`last_read_id_${chatId}`, data[0].id);
    }
    const badge = document.getElementById(`badge-${chatId}`);
    if (badge) badge.style.display = 'none';
  } catch (e) {
    console.error('markChatAsRead:', e);
  }
}

// ================= СВАЙП ДЛЯ УДАЛЕНИЯ =================
function setupSwipeToDelete(el, chatId, container) {
  let startX = 0, currentX = 0, isDragging = false, hasMoved = false;
  const content = el.querySelector('.chat-content');
  if (!content) return;

  el.addEventListener('touchstart', (e) => {
    if (e.touches[0].clientX < window.innerWidth * 0.7) return;
    startX = e.touches[0].clientX;
    currentX = startX;
    isDragging = true;
    hasMoved = false;
    content.style.transition = 'none';
  }, { passive: true });

  el.addEventListener('touchmove', (e) => {
    if (!isDragging) return;
    currentX = e.touches[0].clientX;
    const deltaX = currentX - startX;
    if (Math.abs(deltaX) > 5) hasMoved = true;
    if (deltaX < 0) content.style.transform = `translateX(${Math.max(deltaX, -window.innerWidth)}px)`;
  }, { passive: true });

  el.addEventListener('touchend', () => {
    if (!isDragging) return;
    isDragging = false;
    content.style.transition = 'transform 0.2s ease';
    const deltaX = currentX - startX;
    if (!hasMoved) { content.style.transform = 'translateX(0)'; return; }
    if (deltaX < -window.innerWidth * 0.5) {
      content.style.transform = 'translateX(-100%)';
      setTimeout(async () => {
        el.classList.add('removing');
        setTimeout(async () => {
          try { await db.from('chats').delete().eq('id', chatId); } catch (e) { console.error(e); }
          el.remove();
        }, 300);
      }, 200);
    } else {
      content.style.transform = 'translateX(0)';
    }
    startX = 0; currentX = 0; hasMoved = false;
  });
}

// ================= МОДАЛЬНОЕ ОКНО =================
const modal = document.getElementById('new-chat-modal');
const newChatBtn = document.getElementById('new-chat-btn');
if (newChatBtn) {
  newChatBtn.addEventListener('click', () => { if (modal) modal.classList.add('show'); });
}
window.closeModal = function() {
  if (modal) modal.classList.remove('show');
  const input = document.getElementById('search-id-input');
  if (input) input.value = '';
};

window.createNewChat = async function() {
  const input = document.getElementById('search-id-input');
  if (!input) return;
  const targetId = input.value.trim();
  if (targetId === myProfile.id) { alert('Это ваш собственный ID.'); return; }

  try {
    const { data: profile, error: profileError } = await db.from('profiles').select('*').eq('short_id', targetId).single();
    if (profileError || !profile) { alert('Профиль с таким ID не найден.'); return; }

    const { data: existing } = await db.from('chats').select('*')
      .or(`and(user1_id.eq.${myProfile.id},user2_id.eq.${targetId}),and(user1_id.eq.${targetId},user2_id.eq.${myProfile.id})`).maybeSingle();

    if (existing) { alert(`Чат с ${profile.username} уже существует.`); closeModal(); return; }

    const { data: newChat, error: chatError } = await db.from('chats').insert([{ user1_id: myProfile.id, user2_id: targetId }]).select().single();
    if (chatError) { alert('Ошибка создания чата: ' + chatError.message); return; }

    await db.from('messages').insert([{ username: 'Система', content: `Пользователь ${myProfile.name} создал чат с ${profile.username}`, chat_id: newChat.id, sender_id: 'system' }]);
    alert(`Профиль найден! Чат с ${profile.username} создан.`);
    closeModal();
    loadChatList();
  } catch (e) {
    console.error('createNewChat:', e);
    alert('Ошибка: ' + e.message);
  }
};

// ================= СООБЩЕНИЯ =================
const messagesDiv = document.getElementById('messages');
const messageInput = document.getElementById('message-input');
const sendBtn = document.getElementById('send-btn');
const chatTitleName = document.getElementById('chat-title-name');
const chatTitleCount = document.getElementById('chat-title-count');
let replyTo = null;
let messageCount = 0;

function getPlural(num, forms) {
  let n = Math.abs(num) % 100;
  let n1 = n % 10;
  if (n > 10 && n < 20) return forms[2];
  if (n1 > 1 && n1 < 5) return forms[1];
  if (n1 === 1) return forms[0];
  return forms[2];
}
function updateTitle() {
  if (chatTitleCount) chatTitleCount.innerText = `${messageCount} ${getPlural(messageCount, ['сообщение', 'сообщения', 'сообщений'])}`;
}

async function loadMessages() {
  if (!messagesDiv) return;
  messagesDiv.innerHTML = '';
  lastMessageId = 0;
  try {
    let query = db.from('messages').select('*').order('created_at', { ascending: true });
    if (currentChatId === 'global') query = query.is('chat_id', null);
    else query = query.eq('chat_id', currentChatId);

    const { data: messages } = await query;
    if (messages) {
      const { data: profiles } = await db.from('profiles').select('short_id, username');
      const profileMap = {};
      if (profiles) profiles.forEach(p => profileMap[p.short_id] = p.username);

      messageCount = messages.filter(m => m.username !== 'Система').length;
      updateTitle();
      messages.forEach(msg => {
        if (msg.sender_id && profileMap[msg.sender_id]) msg.username = profileMap[msg.sender_id];
        addMessageToScreen(msg);
        if (msg.id > lastMessageId) lastMessageId = msg.id;
      });
    }
  } catch (e) {
    console.error('loadMessages:', e);
  }
}

function addMessageToScreen(msg, isNew = false) {
  if (!messagesDiv) return;
  if (document.querySelector(`[data-msg-id="${msg.id}"]`)) return;
  const msgElement = document.createElement('div');
  msgElement.dataset.msgId = msg.id;

  if (msg.username === 'Система') {
    msgElement.classList.add('message', 'system');
    msgElement.innerText = msg.content;
  } else {
    msgElement.classList.add('message');
    if (msg.sender_id === myProfile.id || msg.username === myProfile.name) msgElement.classList.add('own');
    msgElement.addEventListener('touchstart', handleTouchStart, { passive: true });
    msgElement.addEventListener('touchmove', handleTouchMove, { passive: true });
    msgElement.addEventListener('touchend', handleTouchEnd, { passive: true });
    msgElement.addEventListener('dblclick', () => setReply(msg));

    let timeHtml = '';
    if (msg.created_at) {
      const date = new Date(msg.created_at);
      const hours = String(date.getHours()).padStart(2, '0');
      const minutes = String(date.getMinutes()).padStart(2, '0');
      timeHtml = `<span class="time">${hours}:${minutes}</span>`;
    }

    let replyHtml = msg.reply_text ? `<div class="reply-quote">${msg.reply_text}</div>` : '';
    msgElement.innerHTML = `<div class="sender">${msg.username}</div>${replyHtml}<div>${msg.content}</div>${timeHtml}`;

    if (isNew && msg.username !== myProfile.name) {
      messageCount++;
      updateTitle();
      if (document.hidden) document.title = `(1) Новое сообщение | AirNet`;
    }
  }
  messagesDiv.appendChild(msgElement);
  messagesDiv.scrollTop = messagesDiv.scrollHeight;
}

async function sendMessage() {
  if (!messageInput || !myProfile) return;
  const content = messageInput.value.trim();
  if (!content) return;
  let msgData = {
    username: myProfile.name,
    content: content,
    chat_id: currentChatId === 'global' ? null : currentChatId,
    sender_id: myProfile.id
  };
  if (replyTo) {
    msgData.reply_text = `${replyTo.username}: ${replyTo.content.substring(0, 20)}...`;
    cancelReply();
  }
  if (sendBtn) sendBtn.disabled = true;
  try {
    const { error, data } = await db.from('messages').insert([msgData]).select().single();
    if (!error && data) {
      messageInput.value = '';
      messageCount++;
      updateTitle();
      addMessageToScreen(data);
      if (data.id > lastMessageId) lastMessageId = data.id;
    } else {
      alert('Ошибка отправки: ' + (error ? error.message : 'Неизвестно'));
      console.error('sendMessage error:', error);
    }
  } catch (e) {
    console.error('sendMessage:', e);
    alert('Ошибка отправки: ' + e.message);
  }
  if (sendBtn) sendBtn.disabled = false;
}

// ================= ПОДПИСКА НА НОВЫЕ СООБЩЕНИЯ =================
function subscribeToNewMessages() {
  try {
    db.channel('public:messages').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, payload => {
      const newMsg = payload.new;
      const msgChatId = newMsg.chat_id || 'global';
      if (msgChatId == currentChatId && document.getElementById('screen-chat-room').classList.contains('active')) {
        addMessageToScreen(newMsg);
        if (newMsg.id > lastMessageId) lastMessageId = newMsg.id;
        markChatAsRead(msgChatId);
      } else {
        if (newMsg.sender_id !== myProfile.id && newMsg.username !== myProfile.name) {
          showUnreadBadge(msgChatId);
        }
      }
      if (newMsg.chat_id) loadChatList();
    }).subscribe();

    db.channel('public:chats').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chats' }, payload => {
      const newChat = payload.new;
      if (newChat.user1_id === myProfile.id || newChat.user2_id === myProfile.id) loadChatList();
    }).subscribe();

    db.channel('public:chats:delete').on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'chats' }, payload => {
      const deletedChatId = payload.old.id;
      const chatEl = document.querySelector(`[data-chat-id="${deletedChatId}"]`);
      if (chatEl) {
        chatEl.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
        chatEl.style.opacity = '0';
        chatEl.style.transform = 'scale(0.9)';
        setTimeout(() => chatEl.remove(), 300);
      }
    }).subscribe();
  } catch (e) {
    console.error('subscribeToNewMessages:', e);
  }
}

function startPolling() {
  setInterval(async () => {
    try {
      if (document.getElementById('screen-chat-room').classList.contains('active')) {
        let query = db.from('messages').select('*').gt('id', lastMessageId).order('created_at', { ascending: true });
        if (currentChatId === 'global') query = query.is('chat_id', null);
        else query = query.eq('chat_id', currentChatId);
        const { data } = await query;
        if (data && data.length > 0) {
          data.forEach(msg => {
            addMessageToScreen(msg);
            if (msg.id > lastMessageId) lastMessageId = msg.id;
          });
        }
      }

      const badgeGlobal = document.getElementById('badge-global');
      if (badgeGlobal) {
        const lastReadGlobal = parseInt(localStorage.getItem('last_read_id_global') || 0);
        const { data: globalMsgs } = await db.from('messages').select('id').is('chat_id', null).order('id', { ascending: false }).limit(1);
        if (globalMsgs && globalMsgs.length > 0 && globalMsgs[0].id > lastReadGlobal) {
          badgeGlobal.style.display = 'flex';
        } else {
          badgeGlobal.style.display = 'none';
        }
      }

      const chatItems = document.querySelectorAll('.chat-item.swipeable');
      for (let item of chatItems) {
        const chatId = item.dataset.chatId;
        if (!chatId) continue;
        const lastRead = parseInt(localStorage.getItem(`last_read_id_${chatId}`) || 0);
        const { data: msgs } = await db.from('messages').select('id').eq('chat_id', chatId).order('id', { ascending: false }).limit(1);
        const badge = document.getElementById(`badge-${chatId}`);
        if (badge) {
          if (msgs && msgs.length > 0 && msgs[0].id > lastRead) badge.style.display = 'flex';
          else badge.style.display = 'none';
        }
      }

      const { data: myChats } = await db.from('chats').select('id').or(`user1_id.eq.${myProfile.id},user2_id.eq.${myProfile.id}`);
      if (myChats) {
        let hasNew = false;
        for (let chat of myChats) {
          if (!document.querySelector(`[data-chat-id="${chat.id}"]`)) {
            hasNew = true;
            break;
          }
        }
        if (hasNew) loadChatList();
      }
    } catch (e) {
      console.error('polling:', e);
    }
  }, 3000);
}

// ================= СВАЙП ДЛЯ ОТВЕТА =================
let touchStartX = 0;
let currentSwipeElement = null;

function handleTouchStart(e) {
  touchStartX = e.changedTouches[0].screenX;
  currentSwipeElement = e.target.closest('.message');
  if (currentSwipeElement) currentSwipeElement.style.transition = 'none';
}
function handleTouchMove(e) {
  if (!currentSwipeElement) return;
  const deltaX = e.changedTouches[0].screenX - touchStartX;
  if (deltaX < 0 && deltaX > -80) currentSwipeElement.style.transform = `translateX(${deltaX}px)`;
}
function handleTouchEnd(e) {
  if (!currentSwipeElement) return;
  const deltaX = e.changedTouches[0].screenX - touchStartX;
  currentSwipeElement.style.transition = 'transform 0.2s ease';
  currentSwipeElement.style.transform = 'translateX(0)';
  if (deltaX < -50) {
    const senderEl = currentSwipeElement.querySelector('.sender');
    const sender = senderEl ? senderEl.innerText : 'Кто-то';
    const content = currentSwipeElement.innerText.replace(sender, '').trim();
    setReply({ username: sender, content: content });
  }
  currentSwipeElement = null;
}

function setReply(msg) {
  replyTo = msg;
  const box = document.getElementById('reply-box');
  const nameEl = document.getElementById('reply-name');
  const textEl = document.getElementById('reply-text');
  if (box) box.style.display = 'flex';
  if (nameEl) nameEl.innerText = msg.username;
  if (textEl) textEl.innerText = msg.content;
  if (messageInput) messageInput.focus();
}
window.cancelReply = function() {
  replyTo = null;
  const box = document.getElementById('reply-box');
  if (box) box.style.display = 'none';
};

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) document.title = 'AirNet';
});

// ================= ЗАПУСК =================
window.onload = () => {
  // Чистим старые ключи
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith('last_read_') && !key.startsWith('last_read_id_')) {
      localStorage.removeItem(key);
    }
  }

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(err => console.log('SW reg failed:', err));
  }

  // Кнопка отправки — вешаем СРАЗУ, не ждём initProfile
  if (sendBtn) sendBtn.addEventListener('click', sendMessage);
  if (messageInput) {
    messageInput.addEventListener('keypress', (e) => {
      if (
