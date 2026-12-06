const SUPABASE_URL = 'https://dqhdhodpbylhdxsaycbu.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_1tDzjfbvBbIcgvmyWG7hQA_9ApoTLei'; 
const db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let myProfile = JSON.parse(localStorage.getItem('airnet_profile_v1'));
let currentChatId = 'global';
let lastMessageId = 0;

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
  await db.from('profiles').upsert({ short_id: myProfile.id, username: myProfile.name }, { onConflict: 'short_id' });
}

document.getElementById('save-name-btn').addEventListener('click', async () => {
  const newName = document.getElementById('profile-name-input').value.trim();
  if (!newName) return;
  myProfile.name = newName;
  localStorage.setItem('airnet_profile_v1', JSON.stringify(myProfile));
  document.getElementById('profile-display-name').innerText = newName;
  await db.from('profiles').upsert({ short_id: myProfile.id, username: newName }, { onConflict: 'short_id' });
  alert('Имя сохранено!');
});

// --- НАВИГАЦИЯ ---
function switchTab(tab) {
  const chatRoom = document.getElementById('screen-chat-room');
  const chatsScreen = document.getElementById('screen-chats');
  const profileScreen = document.getElementById('screen-profile');
  if (chatRoom.classList.contains('active')) chatRoom.classList.remove('active');
  if (tab === 'chats') { profileScreen.classList.remove('active'); chatsScreen.classList.add('active'); } 
  else { chatsScreen.classList.remove('active'); profileScreen.classList.add('active'); }
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById(tab === 'chats' ? 'nav-chats' : 'nav-profile').classList.add('active');
}

async function openGlobalChat() {
  currentChatId = 'global';
  document.getElementById('chat-title-name').innerText = 'Общий чат';
  document.getElementById('screen-chats').classList.remove('active');
  document.getElementById('screen-chat-room').classList.add('active');
  await loadMessages();
}

async function openPersonalChat(chatId, partnerName) {
  currentChatId = chatId;
  document.getElementById('chat-title-name').innerText = partnerName;
  document.getElementById('screen-chats').classList.remove('active');
  document.getElementById('screen-chat-room').classList.add('active');
  await loadMessages();
}

// --- СПИСОК ЧАТОВ ---
async function loadChatList() {
  const container = document.getElementById('chat-list-container');
  // Очищаем контейнер перед загрузкой (можно с анимацией)
  container.innerHTML = `
    <div class="chat-item" onclick="openGlobalChat()">
      <div class="chat-avatar">💬</div>
      <div class="chat-info">
        <div class="chat-name">Общий чат</div>
        <div class="chat-preview">Кликни, чтобы открыть</div>
      </div>
    </div>
  `;

  const { data } = await db.from('chats').select('*').or(`user1_id.eq.${myProfile.id},user2_id.eq.${myProfile.id}`);
  
  if (data) {
    for (let chat of data) {
      const partnerId = chat.user1_id === myProfile.id ? chat.user2_id : chat.user1_id;
      const { data: partnerProfile } = await db.from('profiles').select('username').eq('short_id', partnerId).single();
      const partnerName = partnerProfile ? partnerProfile.username : partnerId;

      const chatEl = document.createElement('div');
      chatEl.className = 'chat-item swipeable';
      // Добавляем data-id, чтобы потом находить элемент
      chatEl.dataset.chatId = chat.id; 
      chatEl.innerHTML = `
        <div class="swipe-delete-bg">Удалить</div>
        <div class="chat-content" onclick="openPersonalChat(${chat.id}, '${partnerName}')">
          <div class="chat-avatar">👤</div>
          <div class="chat-info">
            <div class="chat-name">${partnerName}</div>
            <div class="chat-preview">ID: ${partnerId}</div>
          </div>
        </div>
      `;
      setupSwipeToDelete(chatEl, chat.id, container);
      container.appendChild(chatEl);
    }
  }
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
      // Вместо мгновенного удаления, запускаем анимацию
      content.style.transform = 'translateX(-100%)';
      
      // Ждем завершения свайпа и запускаем плавное удаление
      setTimeout(async () => {
        el.classList.add('removing'); // Добавляем класс анимации
        // Ждем завершения анимации (300мс), потом удаляем из базы и DOM
        setTimeout(async () => {
          await db.from('chats').delete().eq('id', chatId);
          el.remove(); 
        }, 300);
      }, 200);
    } else {
      content.style.transform = 'translateX(0)';
    }
    startX = 0; currentX = 0; hasMoved = false;
  });
}

// --- МОДАЛЬНОЕ ОКНО ---
const modal = document.getElementById('new-chat-modal');
document.getElementById('new-chat-btn').addEventListener('click', () => { modal.style.display = 'flex'; });
function closeModal() {
  modal.style.opacity = '0';
  setTimeout(() => { modal.style.display = 'none'; modal.style.opacity = '1'; document.getElementById('search-id-input').value = ''; }, 200);
}

async function createNewChat() {
  const targetId = document.getElementById('search-id-input').value.trim();
  if (targetId === myProfile.id) { alert('Это ваш собственный ID.'); return; }

  const { data: profile, error: profileError } = await db.from('profiles').select('*').eq('short_id', targetId).single();
  if (profileError || !profile) { alert('Профиль с таким ID не найден.'); return; }

  const { data: existing } = await db.from('chats').select('*')
    .or(`and(user1_id.eq.${myProfile.id},user2_id.eq.${targetId}),and(user1_id.eq.${targetId},user2_id.eq.${myProfile.id})`).maybeSingle();

  if (existing) { alert(`Чат с ${profile.username} уже существует.`); closeModal(); return; }

  const { data: newChat, error: chatError } = await db.from('chats').insert([{ user1_id: myProfile.id, user2_id: targetId }]).select().single();
  if (chatError) { alert('Ошибка создания чата: ' + chatError.message); return; }
  
  await db.from('messages').insert([{ username: 'Система', content: `Пользователь ${myProfile.name} создал чат с ${profile.username}`, chat_id: newChat.id }]);
  alert(`Профиль найден! Чат с ${profile.username} создан.`);
  closeModal();
  
  // Плавно добавляем новый чат в список (без перезагрузки всего списка)
  const container = document.getElementById('chat-list-container');
  const newChatEl = document.createElement('div');
  newChatEl.className = 'chat-item swipeable';
  newChatEl.dataset.chatId = newChat.id;
  newChatEl.innerHTML = `
    <div class="swipe-delete-bg">Удалить</div>
    <div class="chat-content" onclick="openPersonalChat(${newChat.id}, '${profile.username}')">
      <div class="chat-avatar">👤</div>
      <div class="chat-info">
        <div class="chat-name">${profile.username}</div>
        <div class="chat-preview">ID: ${targetId}</div>
      </div>
    </div>
  `;
  setupSwipeToDelete(newChatEl, newChat.id, container);
  container.appendChild(newChatEl);
}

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

  const { data } = await query;
  if (data) {
    messageCount = data.filter(m => m.username !== 'Система').length;
    updateTitle();
    data.forEach(msg => {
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
    if (msg.username === myProfile.name) msgElement.classList.add('own');
    msgElement.addEventListener('touchstart', handleTouchStart, {passive: true});
    msgElement.addEventListener('touchmove', handleTouchMove, {passive: true});
    msgElement.addEventListener('touchend', handleTouchEnd, {passive: true});
    msgElement.addEventListener('dblclick', () => setReply(msg));
    let replyHtml = msg.reply_text ? `<div class="reply-quote">${msg.reply_text}</div>` : '';
    msgElement.innerHTML = `<div class="sender">${msg.username}</div>${replyHtml}<div>${msg.content}</div>`;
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
  let msgData = { username: myProfile.name, content: content, chat_id: currentChatId === 'global' ? null : currentChatId };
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

function subscribeToNewMessages() {
  db.channel('public:messages').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, payload => {
    const newMsg = payload.new;
    const isCurrent = (currentChatId === 'global' && (newMsg.chat_id === null || newMsg.chat_id === '')) || (newMsg.chat_id == currentChatId);
    if (isCurrent) {
      addMessageToScreen(newMsg);
      if (newMsg.id > lastMessageId) lastMessageId = newMsg.id;
    }
    if (newMsg.chat_id) loadChatList(); 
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
  }, 2000);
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
function cancelReply() { replyTo = null; document.getElementById('reply-box').style.display = 'none'; }

document.addEventListener("visibilitychange", () => { if (!document.hidden) document.title = "AirNet"; });

// --- ЗАПУСК ---
window.onload = () => {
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
