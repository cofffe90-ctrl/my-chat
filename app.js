const SUPABASE_URL = 'https://dqhdhodpbylhdxsaycbu.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_1tDzjfbvBbIcgvmyWG7hQA_9ApoTLei'; 
const VAPID_PUBLIC_KEY = 'BH6fkK-6eCAlcsv9XUnw1q3GW_H2wHXSINMmtRdk0BfDiIsUZC5nb69cHhwmTuKvR1SuED9WtUI9F7UxVAobWVQ';
const db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let myProfile = JSON.parse(localStorage.getItem('airnet_profile_v1'));
let currentChatId = 'global';
let lastMessageId = 0;

// --- УВЕДОМЛЕНИЯ ---
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  return Uint8Array.from([...rawData].map(char => char.charCodeAt(0)));
}

window.enableNotifications = async function() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    alert('Твой браузер не поддерживает уведомления.');
    return;
  }
  try {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      alert('Ты запретил уведомления. Разреши их в настройках сайта (в Chrome: замочек -> Настройки сайта -> Уведомления -> Разрешить).');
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

// --- ОФОРМЛЕНИЕ ---
window.applyTheme = function(theme, customColor) {
  const root = document.documentElement;
  document.body.classList.remove('dark-theme');
  document.querySelectorAll('.snowflake').forEach(el => el.remove());

  if (theme === 'winter') {
    root.style.setProperty('--accent', '#a0d8ef');
    root.style.setProperty('--accent-light', '#e0f2fe');
    document.getElementById('check-winter').classList.add('active');
    document.getElementById('check-day').classList.remove('active');
    document.getElementById('check-personal').classList.remove('active');
    document.getElementById('check-dark').classList.remove('active');
    startSnow(30);
  } else if (theme === 'day') {
    const dayColors = ['#f7b731', '#eb3b5a', '#4b7bec', '#20bf6b', '#fd79a8', '#a29bfe'];
    const today = new Date().getDate();
    const color = dayColors[today % dayColors.length];
    root.style.setProperty('--accent', color);
    root.style.setProperty('--accent-light', color + '33');
    document.getElementById('check-winter').classList.remove('active');
    document.getElementById('check-day').classList.add('active');
    document.getElementById('check-personal').classList.remove('active');
    document.getElementById('check-dark').classList.remove('active');
  } else if (theme === 'personal') {
    const color = customColor || '#007bff';
    root.style.setProperty('--accent', color);
    root.style.setProperty('--accent-light', color + '33');
    document.getElementById('check-winter').classList.remove('active');
    document.getElementById('check-day').classList.remove('active');
    document.getElementById('check-personal').classList.add('active');
    document.getElementById('check-dark').classList.remove('active');
  } else if (theme === 'dark') {
    document.body.classList.add('dark-theme');
    document.getElementById('check-winter').classList.remove('active');
    document.getElementById('check-day').classList.remove('active');
    document.getElementById('check-personal').classList.remove('active');
    document.getElementById('check-dark').classList.add('active');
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
  document.getElementById('color-picker-modal').classList.add('show');
  const currentColor = localStorage.getItem('airnet_custom_color') || '#007bff';
  document.getElementById('custom-color').value = currentColor;
};

window.closeColorPicker = function() {
  document.getElementById('color-picker-modal').classList.remove('show');
};

document.getElementById('custom-color').addEventListener('input', (e) => {
  const color = e.target.value;
  if (color === '#000000' || color === '#ffffff') return;
  applyTheme('personal', color);
});

// Загрузка темы при старте
const savedTheme = localStorage.getItem('airnet_theme') || 'personal';
const savedColor = localStorage.getItem('airnet_custom_color') || '#007bff';
(function() {
  const root = document.documentElement;
  if (savedTheme === 'winter') {
    root.style.setProperty('--accent', '#a0d8ef');
    root.style.setProperty('--accent-light', '#e0f2fe');
    document.getElementById('check-winter').classList.add('active');
    startSnow(30);
  } else if (savedTheme === 'day') {
    const dayColors = ['#f7b731', '#eb3b5a', '#4b7bec', '#20bf6b', '#fd79a8', '#a29bfe'];
    const today = new Date().getDate();
    const color = dayColors[today % dayColors.length];
    root.style.setProperty('--accent', color);
    root.style.setProperty('--accent-light', color + '33');
    document.getElementById('check-day').classList.add('active');
  } else if (savedTheme === 'personal') {
    root.style.setProperty('--accent', savedColor);
    root.style.setProperty('--accent-light', savedColor + '33');
    document.getElementById('check-personal').classList.add('active');
  } else if (savedTheme === 'dark') {
    document.body.classList.add('dark-theme');
    document.getElementById('check-dark').classList.add('active');
  }
})();

// --- ПРОФИЛЬ ---
async function initProfile() {
  if (!myProfile) {
    const randomId = Math.floor(1000 + Math.random() * 9000).toString();
    myProfile = { id: randomId, name: 'Аноним' };
    localStorage.setItem('airnet_profile_v1', JSON.stringify(myProfile));
  }
  document.getElementById('profile-id').innerText = myProfile.id;
  document.getElementById('profile-display-name').innerText = myProfile.name;
  document.getElementById('profile-name-input').value = myProfile.name;
  
  // Добавляем разделитель и пункт уведомлений
  const themeSection = document.querySelector('.theme-section');
  if (themeSection && !document.getElementById('notify-item')) {
    // 1. Создаем разделитель и ставим его ПЕРЕД уведомлениями
    const divider = document.createElement('div');
    divider.className = 'divider';
    
    // 2. Создаем сам пункт уведомлений (как theme-item)
    const notifyItem = document.createElement('div');
    notifyItem.id = 'notify-item';
    notifyItem.className = 'theme-item'; // Тот же класс, что у тем
    notifyItem.onclick = window.enableNotifications;
    notifyItem.innerHTML = `
      <span>Уведомления</span>
      <div class="theme-checkbox" id="check-notify"></div>
    `;
    
    // 3. Вставляем: сначала разделитель, потом пункт (сразу после блока тем)
    themeSection.parentNode.insertBefore(divider, themeSection.nextSibling);
    themeSection.parentNode.insertBefore(notifyItem, divider.nextSibling);
  }

  await db.from('profiles').upsert({ short_id: myProfile.id, username: myProfile.name, last_seen: new Date().toISOString() }, { onConflict: 'short_id' });
  setInterval(updateLastSeen, 30000);
  updateLastSeen();
}

async function updateLastSeen() {
  await db.from('profiles').update({ last_seen: new Date().toISOString() }).eq('short_id', myProfile.id);
}

document.getElementById('save-name-btn').addEventListener('click', async () => {
  const newName = document.getElementById('profile-name-input').value.trim();
  if (!newName) return;
  myProfile.name = newName;
  localStorage.setItem('airnet_profile_v1', JSON.stringify(myProfile));
  document.getElementById('profile-display-name').innerText = newName;
  await db.from('profiles').upsert({ short_id: myProfile.id, username: newName, last_seen: new Date().toISOString() }, { onConflict: 'short_id' });
  alert('Имя сохранено!');
  if (currentChatId) loadMessages(); 
});

// --- НАВИГАЦИЯ ---
window.switchTab = function(tab) {
  const chatRoom = document.getElementById('screen-chat-room');
  const chatsScreen = document.getElementById('screen-chats');
  const profileScreen = document.getElementById('screen-profile');
  if (chatRoom.classList.contains('active')) chatRoom.classList.remove('active');
  if (tab === 'chats') { profileScreen.classList.remove('active'); chatsScreen.classList.add('active'); } 
  else { chatsScreen.classList.remove('active'); profileScreen.classList.add('active'); }
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById(tab === 'chats' ? 'nav-chats' : 'nav-profile').classList.add('active');
};

window.openGlobalChat = async function() {
  currentChatId = 'global';
  document.getElementById('chat-title-name').innerText = 'Общий чат';
  document.getElementById('chat-status').innerText = ''; 
  document.getElementById('screen-chats').classList.remove('active');
  document.getElementById('screen-chat-room').classList.add('active');
  await markChatAsRead('global');
  await loadMessages();
};

window.openPersonalChat = async function(chatId, partnerName, partnerId) {
  currentChatId = chatId;
  document.getElementById('chat-title-name').innerText = partnerName;
  document.getElementById('screen-chats').classList.remove('active');
  document.getElementById('screen-chat-room').classList.add('active');
  await markChatAsRead(chatId);
  await loadMessages();
  updateChatStatus(partnerId);
  setInterval(() => updateChatStatus(partnerId), 30000);
};

async function updateChatStatus(partnerId) {
  if (!partnerId) return;
  const { data } = await db.from('profiles').select('last_seen').eq('short_id', partnerId).single();
  if (data && data.last_seen) {
    const lastSeen = new Date(data.last_seen);
    const diffMin = Math.floor((new Date() - lastSeen) / 60000);
    let statusText = '';
    if (diffMin < 1) statusText = 'в сети';
    else if (diffMin < 60) statusText = `был(а) ${diffMin} мин. назад`;
    else if (diffMin < 1440) statusText = `был(а) ${Math.floor(diffMin / 60)} ч. назад`;
    else statusText = 'был(а) давно';
    document.getElementById('chat-status').innerText = statusText;
  }
}

// --- СПИСОК ЧАТОВ ---
async function loadChatList() {
  const container = document.getElementById('chat-list-container');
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
}

async function checkUnread(chatId) {
  let query = db.from('messages').select('id').order('created_at', { ascending: false }).limit(1);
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
}

function showUnreadBadge(chatId) {
  const badge = document.getElementById(`badge-${chatId}`);
  if (badge && badge.style.display === 'none') {
    badge.style.display = 'flex'; 
  }
}

async function markChatAsRead(chatId) {
  let query = db.from('messages').select('id').order('created_at', { ascending: false }).limit(1);
  if (chatId === 'global') query = query.is('chat_id', null);
  else query = query.eq('chat_id', chatId);
  
  const { data } = await query;
  if (data && data.length > 0) {
    localStorage.setItem(`last_read_id_${chatId}`, data[0].id);
  }
  const badge = document.getElementById(`badge-${chatId}`);
  if (badge) badge.style.display = 'none';
}

// --- СВАЙП ДЛЯ УДАЛЕНИЯ ---
function setupSwipeToDelete(el, chatId, container) {
  let startX = 0, currentX = 0, isDragging = false, hasMoved = false;
  const content = el.querySelector('.chat-content');
  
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
        setTimeout(async () => { await db.from('chats').delete().eq('id', chatId); el.remove(); }, 300);
      }, 200);
    } else {
      content.style.transform = 'translateX(0)';
    }
    startX = 0; currentX = 0; hasMoved = false;
  });
}

// --- МОДАЛЬНОЕ ОКНО ---
const modal = document.getElementById('new-chat-modal');
document.getElementById('new-chat-btn').addEventListener('click', () => { modal.classList.add('show'); });
window.closeModal = function() {
  modal.classList.remove('show');
  document.getElementById('search-id-input').value = '';
};

window.createNewChat = async function() {
  const targetId = document.getElementById('search-id-input').value.trim();
  if (targetId === myProfile.id) { alert('Это ваш собственный ID.'); return; }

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
};

// --- СООБЩЕНИЯ ---
const messagesDiv = document.getElementById('messages');
const messageInput = document.getElementById('message-input');
const sendBtn = document.getElementById('send-btn');
const chatTitleName = document.getElementById('chat-title-name');
const chatTitleCount = document.getElementById('chat-title-count');
let replyTo = null;
let messageCount = 0;

function getPlural(num, forms) { let n = Math.abs(num) % 100; let n1 = n % 10; if (n > 10 && n < 20) return forms[2]; if (n1 > 1 && n1 < 5) return forms[1]; if (n1 === 1) return forms[0]; return forms[2]; }
function updateTitle() { chatTitleCount.innerText = `${messageCount} ${getPlural(messageCount, ['сообщение', 'сообщения', 'сообщений'])}`; }

async function loadMessages() {
  messagesDiv.innerHTML = '';
  lastMessageId = 0;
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
      if (msg.sender_id && profileMap[msg.sender_id]) {
        msg.username = profileMap[msg.sender_id];
      }
      addMessageToScreen(msg);
      if (msg.id > lastMessageId) lastMessageId = msg.id;
    });
  }
}

function addMessageToScreen(msg, isNew = false) {
  if (document.querySelector(`[data-msg-id="${msg.id}"]`)) return;
  const msgElement = document.createElement('div');
  msgElement.dataset.msgId = msg.id;
  
  if (msg.username === 'Система') {
    msgElement.classList.add('message', 'system');
    msgElement.innerText = msg.content; 
  } else {
    msgElement.classList.add('message');
    if (msg.sender_id === myProfile.id || msg.username === myProfile.name) msgElement.classList.add('own');
    msgElement.addEventListener('touchstart', handleTouchStart, {passive: true});
    msgElement.addEventListener('touchmove', handleTouchMove, {passive: true});
    msgElement.addEventListener('touchend', handleTouchEnd, {passive: true});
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
      messageCount++; updateTitle();
      if (document.hidden) document.title = `(1) Новое сообщение | AirNet`;
    }
  }
  messagesDiv.appendChild(msgElement);
  messagesDiv.scrollTop = messagesDiv.scrollHeight;
}

async function sendMessage() {
  const content = messageInput.value.trim();
  if (!content) return;
  let msgData = { 
    username: myProfile.name, 
    content: content, 
    chat_id: currentChatId === 'global' ? null : currentChatId,
    sender_id: myProfile.id
  };
  if (replyTo) { msgData.reply_text = `${replyTo.username}: ${replyTo.content.substring(0, 20)}...`; cancelReply(); }
  sendBtn.disabled = true;
  const { error, data } = await db.from('messages').insert([msgData]).select().single();
  if (!error && data) { 
    messageInput.value = ''; 
    messageCount++; 
    updateTitle(); 
    addMessageToScreen(data); 
    if (data.id > lastMessageId) lastMessageId = data.id;
  } else {
    alert("Ошибка отправки: " + (error ? error.message : "Неизвестно"));
  }
  sendBtn.disabled = false;
}

// --- ПОДПИСКА НА НОВЫЕ СООБЩЕНИЯ И ЧАТЫ ---
function subscribeToNewMessages() {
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
    if (newChat.user1_id === myProfile.id || newChat.user2_id === myProfile.id) {
      loadChatList();
    }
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
}

function startPolling() {
  setInterval(async () => {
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

    const lastReadGlobal = parseInt(localStorage.getItem('last_read_id_global') || 0);
    const { data: globalMsgs } = await db.from('messages').select('id').is('chat_id', null).order('created_at', { ascending: false }).limit(1);
    if (globalMsgs && globalMsgs.length > 0 && globalMsgs[0].id > lastReadGlobal) {
      document.getElementById('badge-global').style.display = 'flex';
    } else {
      document.getElementById('badge-global').style.display = 'none';
    }

    const chatItems = document.querySelectorAll('.chat-item.swipeable');
    for (let item of chatItems) {
      const chatId = item.dataset.chatId;
      if (!chatId) continue;
      const lastRead = parseInt(localStorage.getItem(`last_read_id_${chatId}`) || 0);
      const { data: msgs } = await db.from('messages').select('id').eq('chat_id', chatId).order('created_at', { ascending: false }).limit(1);
      if (msgs && msgs.length > 0 && msgs[0].id > lastRead) {
        const badge = document.getElementById(`badge-${chatId}`);
        if (badge) badge.style.display = 'flex';
      } else {
        const badge = document.getElementById(`badge-${chatId}`);
        if (badge) badge.style.display = 'none';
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
  }, 3000);
}

// --- СВАЙП ДЛЯ ОТВЕТА ---
let touchStartX = 0; let currentSwipeElement = null;
function handleTouchStart(e) { touchStartX = e.changedTouches[0].screenX; currentSwipeElement = e.target.closest('.message'); if (currentSwipeElement) currentSwipeElement.style.transition = 'none'; }
function handleTouchMove(e) { if (!currentSwipeElement) return; const deltaX = e.changedTouches[0].screenX - touchStartX; if (deltaX < 0 && deltaX > -80) currentSwipeElement.style.transform = `translateX(${deltaX}px)`; }
function handleTouchEnd(e) {
  if (!currentSwipeElement) return;
  const deltaX = e.changedTouches[0].screenX - touchStartX;
  currentSwipeElement.style.transition = 'transform 0.2s ease';
  currentSwipeElement.style.transform = 'translateX(0)';
  if (deltaX < -50) {
    const sender = currentSwipeElement.querySelector('.sender').innerText;
    const content = currentSwipeElement.innerText.replace(sender, '').trim();
    setReply({ username: sender, content: content });
  }
  currentSwipeElement = null;
}
function setReply(msg) { replyTo = msg; document.getElementById('reply-box').style.display = 'flex'; document.getElementById('reply-name').innerText = msg.username; document.getElementById('reply-text').innerText = msg.content; messageInput.focus(); }
window.cancelReply = function() { replyTo = null; document.getElementById('reply-box').style.display = 'none'; };

document.addEventListener("visibilitychange", () => { if (!document.hidden) document.title = "AirNet"; });

// --- ЗАПУСК ---
window.onload = () => {
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith('last_read_') && !key.startsWith('last_read_id_')) {
      localStorage.removeItem(key);
    }
  }

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(err => console.log('SW reg failed:', err));
  }

  initProfile().then(() => {
    loadChatList();
    document.getElementById('screen-chats').classList.add('active');
    document.getElementById('bottom-nav').style.display = 'flex';
    subscribeToNewMessages();
    startPolling();
  });
  sendBtn.addEventListener('click', sendMessage);
  messageInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') sendMessage(); });
};
