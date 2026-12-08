const SUPABASE_URL = 'https://dqhdhodpbylhdxsaycbu.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_1tDzjfbvBbIcgvmyWG7hQA_9ApoTLei';

const db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// ТВОЙ ПУБЛИЧНЫЙ VAPID КЛЮЧ
const VAPID_PUBLIC_KEY = 'BFa4wE4jUUQh-pa9JgMeNJOTxo_hLyOVB_imam-803PdGBlDm9S6VFL_sQ4yCs7E7avKYXpOLI-HgsP2FSqO1zI';

let myProfile = JSON.parse(localStorage.getItem('airnet_profile_v1'));
let currentChatId = 'global';
let lastMessageId = 0;
let statusInterval = null;

// ================= УВЕДОМЛЕНИЯ (PUSH) =================
window.enableNotifications = async function() {
  if (!myProfile) { alert('Профиль ещё не загружен. Подожди секунду.'); return; }

  try {
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') { 
      alert('Ты запретил уведомления. Разреши их в настройках браузера.'); 
      return; 
    }

    const registration = await navigator.serviceWorker.ready;
    
    // Проверяем, есть ли уже подписка в браузере
    let subscription = await registration.pushManager.getSubscription();

    // Если нет - подписываемся
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
      });
    }

    // Проверяем, есть ли она уже в базе, чтобы не дублировать
    const { data: existing } = await db.from('push_subscriptions')
      .select('id')
      .eq('user_short_id', myProfile.id)
      .eq('subscription->>endpoint', subscription.endpoint); // Сравниваем по уникальному адресу

    if (!existing || existing.length === 0) {
      await db.from('push_subscriptions').insert([{ 
        user_short_id: myProfile.id, 
        subscription: subscription 
      }]);
    }

    document.getElementById('check-notify').classList.add('active');
    alert('Уведомления включены!');
    
  } catch (e) {
    console.error(e);
    alert('Ошибка подписки: ' + e.message);
  }
};

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  return Uint8Array.from([...rawData].map(char => char.charCodeAt(0)));
}

// Проверка при загрузке: если подписка уже есть, зажигаем галочку
async function checkNotificationStatus() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      document.getElementById('check-notify')?.classList.add('active');
    }
  } catch (e) { console.log('Ошибка проверки уведомлений:', e); }
}

// ================= ТЕМЫ =================
window.applyTheme = function(theme, customColor) {
  const root = document.documentElement;
  document.body.classList.remove('dark-theme');
  document.querySelectorAll('.snowflake').forEach(el => el.remove());
  const setActive = (id, active) => { const el = document.getElementById(id); if (el) el.classList.toggle('active', active); };
  if (theme === 'winter') {
    root.style.setProperty('--accent', '#a0d8ef'); root.style.setProperty('--accent-light', '#e0f2fe');
    setActive('check-winter', true); startSnow(30);
  } else if (theme === 'day') {
    const dayColors = ['#f7b731', '#eb3b5a', '#4b7bec', '#20bf6b', '#fd79a8', '#a29bfe'];
    const color = dayColors[new Date().getDate() % dayColors.length];
    root.style.setProperty('--accent', color); root.style.setProperty('--accent-light', color + '33');
    setActive('check-day', true);
  } else if (theme === 'personal') {
    const color = customColor || '#007bff';
    root.style.setProperty('--accent', color); root.style.setProperty('--accent-light', color + '33');
    setActive('check-personal', true);
  } else if (theme === 'dark') {
    document.body.classList.add('dark-theme'); setActive('check-dark', true);
  }
  localStorage.setItem('airnet_theme', theme);
  if (customColor) localStorage.setItem('airnet_custom_color', customColor);
};

function startSnow(count) {
  for (let i = 0; i < count; i++) {
    const flake = document.createElement('div'); flake.classList.add('snowflake'); flake.innerText = '❄';
    flake.style.left = (i * (100 / count)) + 'vw';
    flake.style.animationDuration = (Math.random() * 5 + 5) + 's';
    flake.style.animationDelay = (Math.random() * 10) + 's';
    document.body.appendChild(flake);
  }
}

window.setTheme = function(theme) { applyTheme(theme, localStorage.getItem('airnet_custom_color')); if (theme === 'personal') openColorPicker(); };
window.openColorPicker = function() { document.getElementById('color-picker-modal')?.classList.add('show'); const i = document.getElementById('custom-color'); if(i) i.value = localStorage.getItem('airnet_custom_color') || '#007bff'; };
window.closeColorPicker = function() { document.getElementById('color-picker-modal')?.classList.remove('show'); };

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

  // Добавляем кнопку уведомлений, если её нет
  const themeSection = document.querySelector('.theme-section');
  if (themeSection && !document.getElementById('notify-item')) {
    const notifyItem = document.createElement('div');
    notifyItem.id = 'notify-item';
    notifyItem.className = 'theme-item';
    notifyItem.onclick = window.enableNotifications;
    notifyItem.innerHTML = `<span>Уведомления</span><div class="theme-checkbox" id="check-notify"></div>`;
    themeSection.appendChild(notifyItem);
    
    // Проверяем статус при загрузке
    checkNotificationStatus();
  }

  try {
    await db.from('profiles').upsert({ short_id: myProfile.id, username: myProfile.name, last_seen: new Date().toISOString() }, { onConflict: 'short_id' });
  } catch (e) { console.error(e); }
  setInterval(() => db.from('profiles').update({ last_seen: new Date().toISOString() }).eq('short_id', myProfile.id), 30000);
}

document.getElementById('save-name-btn')?.addEventListener('click', async () => {
  const newName = document.getElementById('profile-name-input').value.trim();
  if (!newName) return;
  myProfile.name = newName;
  localStorage.setItem('airnet_profile_v1', JSON.stringify(myProfile));
  document.getElementById('profile-display-name').innerText = newName;
  await db.from('profiles').update({ username: newName }).eq('short_id', myProfile.id);
  alert('Имя сохранено!');
  if (currentChatId) loadMessages();
});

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
  document.getElementById(tab === 'chats' ? 'nav-chats' : 'nav-profile')?.classList.add('active');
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
  clearInterval(statusInterval);
  statusInterval = setInterval(() => updateChatStatus(partnerId), 30000);
};

async function updateChatStatus(partnerId) {
  if (!partnerId) return;
  const { data } = await db.from('profiles').select('last_seen').eq('short_id', partnerId).single();
  const statusEl = document.getElementById('chat-status');
  if (data && data.last_seen) {
    const diffMin = Math.floor((new Date() - new Date(data.last_seen)) / 60000);
    statusEl.innerText = diffMin < 1 ? 'в сети' : diffMin < 60 ? `был(а) ${diffMin} мин. назад` : 'был(а) давно';
  }
}

// ================= СПИСОК ЧАТОВ (С АВТООБНОВЛЕНИЕМ) =================
async function loadChatList() {
  const container = document.getElementById('chat-list-container');
  if (!container) return;
  
  // Очищаем всё, чтобы обновить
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

  try {
    const { data: chats } = await db.from('chats').select('*').or(`user1_id.eq.${myProfile.id},user2_id.eq.${myProfile.id}`);
    if (chats) {
      for (let chat of chats) {
        const partnerId = chat.user1_id === myProfile.id ? chat.user2_id : chat.user1_id;
        const { data: p } = await db.from('profiles').select('username').eq('short_id', partnerId).single();
        const partnerName = p ? p.username : partnerId;
        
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
        setupSwipeToDelete(chatEl, chat.id);
        container.appendChild(chatEl);
        checkUnread(chat.id);
      }
    }
    checkUnread('global');
  } catch (e) { console.error(e); }
}

async function checkUnread(chatId) {
  let query = db.from('messages').select('id').order('id', { ascending: false }).limit(1);
  query = chatId === 'global' ? query.is('chat_id', null) : query.eq('chat_id', chatId);
  const { data } = await query;
  if (data && data.length > 0 && data[0].id > parseInt(localStorage.getItem(`last_read_id_${chatId}`) || 0)) {
    document.getElementById(`badge-${chatId}`).style.display = 'flex';
  }
}

async function markChatAsRead(chatId) {
  let query = db.from('messages').select('id').order('id', { ascending: false }).limit(1);
  query = chatId === 'global' ? query.is('chat_id', null) : query.eq('chat_id', chatId);
  const { data } = await query;
  if (data && data.length > 0) localStorage.setItem(`last_read_id_${chatId}`, data[0].id);
  document.getElementById(`badge-${chatId}`).style.display = 'none';
}

function setupSwipeToDelete(el, chatId) {
  let startX = 0, isDragging = false;
  const content = el.querySelector('.chat-content');
  el.addEventListener('touchstart', (e) => {
    if (e.touches[0].clientX < window.innerWidth * 0.7) return;
    startX = e.touches[0].clientX; isDragging = true; content.style.transition = 'none';
  }, { passive: true });
  el.addEventListener('touchmove', (e) => {
    if (!isDragging) return;
    const deltaX = e.touches[0].clientX - startX;
    if (deltaX < 0) content.style.transform = `translateX(${Math.max(deltaX, -window.innerWidth)}px)`;
  }, { passive: true });
  el.addEventListener('touchend', (e) => {
    if (!isDragging) return; isDragging = false; content.style.transition = 'transform 0.2s ease';
    if (e.changedTouches[0].clientX - startX < -window.innerWidth * 0.5) {
      content.style.transform = 'translateX(-100%)';
      setTimeout(async () => { await db.from('chats').delete().eq('id', chatId); el.remove(); }, 200);
    } else content.style.transform = 'translateX(0)';
  });
}

// ================= СОЗДАНИЕ ЧАТА =================
document.getElementById('new-chat-btn')?.addEventListener('click', () => document.getElementById('new-chat-modal').classList.add('show'));
window.closeModal = function() { document.getElementById('new-chat-modal').classList.remove('show'); document.getElementById('search-id-input').value = ''; };

window.createNewChat = async function() {
  const targetId = document.getElementById('search-id-input').value.trim();
  if (targetId === myProfile.id) return alert('Это ваш ID.');
  const { data: p } = await db.from('profiles').select('*').eq('short_id', targetId).single();
  if (!p) return alert('Профиль не найден.');
  const { data: existing } = await db.from('chats').select('*').or(`and(user1_id.eq.${myProfile.id},user2_id.eq.${targetId}),and(user1_id.eq.${targetId},user2_id.eq.${myProfile.id})`).maybeSingle();
  if (existing) { alert('Чат уже существует.'); closeModal(); return; }
  
  const { data: newChat, error } = await db.from('chats').insert([{ user1_id: myProfile.id, user2_id: targetId }]).select().single();
  if (error) return alert(error.message);
  
  // Добавляем системное сообщение
  await db.from('messages').insert([{ username: 'Система', content: `Создан чат с ${p.username}`, chat_id: newChat.id, sender_id: 'system' }]);
  
  closeModal();
  loadChatList(); // Мгновенно обновляем список
};

// ================= СООБЩЕНИЯ =================
async function loadMessages() {
  const div = document.getElementById('messages');
  div.innerHTML = ''; lastMessageId = 0;
  let query = db.from('messages').select('*').order('created_at', { ascending: true });
  query = currentChatId === 'global' ? query.is('chat_id', null) : query.eq('chat_id', currentChatId);
  const { data } = await query;
  if (data) {
    const { data: profs } = await db.from('profiles').select('short_id, username');
    const map = {}; profs?.forEach(p => map[p.short_id] = p.username);
    data.forEach(msg => {
      if (msg.sender_id && map[msg.sender_id]) msg.username = map[msg.sender_id];
      addMessageToScreen(msg);
      if (msg.id > lastMessageId) lastMessageId = msg.id;
    });
  }
}

function addMessageToScreen(msg, isNew = false) {
  const div = document.getElementById('messages');
  if (document.querySelector(`[data-msg-id="${msg.id}"]`)) return;
  
  const el = document.createElement('div');
  el.dataset.msgId = msg.id;
  
  if (msg.username === 'Система') {
    el.classList.add('message', 'system');
    el.innerText = msg.content;
  } else {
    el.classList.add('message');
    if (msg.sender_id === myProfile.id || msg.username === myProfile.name) el.classList.add('own');
    el.addEventListener('touchstart', handleTouchStart, { passive: true });
    el.addEventListener('touchmove', handleTouchMove, { passive: true });
    el.addEventListener('touchend', handleTouchEnd, { passive: true });
    
    let timeHtml = msg.created_at ? `<span class="time">${new Date(msg.created_at).getHours().toString().padStart(2,'0')}:${new Date(msg.created_at).getMinutes().toString().padStart(2,'0')}</span>` : '';
    let replyHtml = msg.reply_text ? `<div class="reply-quote">${msg.reply_text}</div>` : '';
    el.innerHTML = `<div class="sender">${msg.username}</div>${replyHtml}<div>${msg.content}</div>${timeHtml}`;
    
    // Если пришло новое сообщение в открытом чате
    if (isNew && msg.sender_id !== myProfile.id) {
      if (document.hidden) document.title = `(1) Новое сообщение | AirNet`;
    }
  }
  div.appendChild(el); div.scrollTop = div.scrollHeight;
}

document.getElementById('send-btn')?.addEventListener('click', async () => {
  const input = document.getElementById('message-input');
  const content = input.value.trim(); if (!content) return;
  
  let msgData = { username: myProfile.name, content, chat_id: currentChatId === 'global' ? null : currentChatId, sender_id: myProfile.id };
  if (replyTo) { msgData.reply_text = `${replyTo.username}: ${replyTo.content.substring(0,20)}...`; cancelReply(); }
  
  const { error, data } = await db.from('messages').insert([msgData]).select().single();
  if (!error) { input.value = ''; addMessageToScreen(data); }
});

// ================= ПОДПИСКА НА ИЗМЕНЕНИЯ (МГНОВЕННОЕ ОБНОВЛЕНИЕ) =================
function subscribeToChanges() {
  db.channel('public:messages').on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, payload => {
    if (payload.eventType === 'INSERT') {
      const newMsg = payload.new;
      const msgChatId = newMsg.chat_id || 'global';
      // Если мы в этом чате - рисуем сообщение
      if (msgChatId == currentChatId && document.getElementById('screen-chat-room').classList.contains('active')) {
        addMessageToScreen(newMsg, true);
        if (newMsg.id > lastMessageId) lastMessageId = newMsg.id;
        markChatAsRead(msgChatId);
      }
    }
    // В любом случае обновляем главный экран (чтобы увидеть новые сообщения/чаты)
    if (!document.getElementById('screen-chat-room').classList.contains('active')) {
      loadChatList();
    }
  }).subscribe();

  db.channel('public:chats').on('postgres_changes', { event: '*', schema: 'public', table: 'chats' }, payload => {
    // Обновляем список чатов при создании/удалении
    loadChatList();
  }).subscribe();
}

// ================= СВАЙП ДЛЯ ОТВЕТА =================
let touchStartX = 0, currentSwipeElement = null;
function handleTouchStart(e) { touchStartX = e.changedTouches[0].screenX; currentSwipeElement = e.target.closest('.message'); if (currentSwipeElement) currentSwipeElement.style.transition = 'none'; }
function handleTouchMove(e) { if (!currentSwipeElement) return; const d = e.changedTouches[0].screenX - touchStartX; if (d < 0 && d > -80) currentSwipeElement.style.transform = `translateX(${d}px)`; }
function handleTouchEnd(e) {
  if (!currentSwipeElement) return;
  const d = e.changedTouches[0].screenX - touchStartX;
  currentSwipeElement.style.transition = 'transform 0.2s ease'; currentSwipeElement.style.transform = 'translateX(0)';
  if (d < -50) { const s = currentSwipeElement.querySelector('.sender').innerText; setReply({ username: s, content: currentSwipeElement.innerText.replace(s, '').trim() }); }
  currentSwipeElement = null;
}
function setReply(msg) { replyTo = msg; document.getElementById('reply-box').style.display = 'flex'; document.getElementById('reply-name').innerText = msg.username; document.getElementById('reply-text').innerText = msg.content; document.getElementById('message-input').focus(); }
window.cancelReply = function() { replyTo = null; document.getElementById('reply-box').style.display = 'none'; };

document.addEventListener('visibilitychange', () => { if (!document.hidden) document.title = 'AirNet'; });

// ================= ЗАПУСК =================
window.onload = () => {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(e => console.log(e));
  
  document.getElementById('message-input')?.addEventListener('keypress', (e) => { if (e.key === 'Enter') document.getElementById('send-btn').click(); });

  initProfile().then(() => {
    loadChatList();
    document.getElementById('screen-chats').classList.add('active');
    document.getElementById('bottom-nav').style.display = 'flex';
    subscribeToChanges(); // Запускаем слушатель
  });
};
