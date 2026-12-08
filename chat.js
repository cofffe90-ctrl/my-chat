// ================= СПИСОК ЧАТОВ =================
async function loadChatList() {
  const container = document.getElementById('chat-list-container');
  if (!container) return;
  container.innerHTML = `<div class="chat-item" id="global-chat-item" onclick="openGlobalChat()"><div class="chat-avatar">💬</div><div class="chat-info"><div class="chat-name">Общий чат</div><div class="chat-preview">Кликни, чтобы открыть</div></div><div class="unread-badge" id="badge-global" style="display: none;">!</div></div>`;
  try {
    const { data } = await db.from('chats').select('*').or(`user1_id.eq.${myProfile.id},user2_id.eq.${myProfile.id}`);
    if (data) {
      const addedPartners = [];
      for (let chat of data) {
        const partnerId = chat.user1_id === myProfile.id ? chat.user2_id : chat.user1_id;
        if (addedPartners.includes(partnerId)) continue;
        addedPartners.push(partnerId);
        const { data: partnerProfile } = await db.from('profiles').select('username').eq('short_id', partnerId).single();
        const partnerName = partnerProfile ? partnerProfile.username : partnerId;
        const chatEl = document.createElement('div');
        chatEl.className = 'chat-item swipeable'; chatEl.dataset.chatId = chat.id;
        chatEl.innerHTML = `<div class="swipe-delete-bg">Удалить</div><div class="chat-content" onclick="openPersonalChat(${chat.id}, '${partnerName}', '${partnerId}')"><div class="chat-avatar">👤</div><div class="chat-info"><div class="chat-name">${partnerName}</div><div class="chat-preview">ID: ${partnerId}</div></div><div class="unread-badge" id="badge-${chat.id}" style="display: none;">!</div></div>`;
        setupSwipeToDelete(chatEl, chat.id, container); container.appendChild(chatEl); checkUnread(chat.id);
      }
    }
    checkUnread('global');
  } catch (e) { console.error('loadChatList:', e); }
}

async function checkUnread(chatId) {
  let q = db.from('messages').select('id').order('id', { ascending: false }).limit(1);
  q = chatId === 'global' ? q.is('chat_id', null) : q.eq('chat_id', chatId);
  const { data } = await q;
  if (data && data.length > 0) {
    const lastMsgId = data[0].id; const lastReadId = parseInt(localStorage.getItem(`last_read_id_${chatId}`) || 0);
    if (lastMsgId > lastReadId) { const b = document.getElementById(`badge-${chatId}`); if (b) b.style.display = 'flex'; }
  }
}

async function markChatAsRead(chatId) {
  let q = db.from('messages').select('id').order('id', { ascending: false }).limit(1);
  q = chatId === 'global' ? q.is('chat_id', null) : q.eq('chat_id', chatId);
  const { data } = await q;
  if (data && data.length > 0) localStorage.setItem(`last_read_id_${chatId}`, data[0].id);
  const b = document.getElementById(`badge-${chatId}`); if (b) b.style.display = 'none';
}

// ================= СВАЙП ДЛЯ УДАЛЕНИЯ =================
function setupSwipeToDelete(el, chatId, container) {
  let startX = 0, currentX = 0, isDragging = false, hasMoved = false;
  const content = el.querySelector('.chat-content');
  if (!content) return;
  el.addEventListener('touchstart', (e) => { if (e.touches[0].clientX < window.innerWidth * 0.7) return; startX = e.touches[0].clientX; currentX = startX; isDragging = true; hasMoved = false; content.style.transition = 'none'; }, { passive: true });
  el.addEventListener('touchmove', (e) => { if (!isDragging) return; currentX = e.touches[0].clientX; const deltaX = currentX - startX; if (Math.abs(deltaX) > 5) hasMoved = true; if (deltaX < 0) content.style.transform = `translateX(${Math.max(deltaX, -window.innerWidth)}px)`; }, { passive: true });
  el.addEventListener('touchend', () => { if (!isDragging) return; isDragging = false; content.style.transition = 'transform 0.2s ease'; const deltaX = currentX - startX; if (!hasMoved) { content.style.transform = 'translateX(0)'; return; } if (deltaX < -window.innerWidth * 0.5) { content.style.transform = 'translateX(-100%)'; setTimeout(async () => { el.classList.add('removing'); setTimeout(async () => { await db.from('chats').delete().eq('id', chatId); el.remove(); }, 300); }, 200); } else content.style.transform = 'translateX(0)'; startX = 0; currentX = 0; hasMoved = false; });
}

// ================= МОДАЛЬНОЕ ОКНО =================
const modal = document.getElementById('new-chat-modal');
document.getElementById('new-chat-btn')?.addEventListener('click', () => { if (modal) modal.classList.add('show'); });
window.closeModal = function() { if (modal) modal.classList.remove('show'); const input = document.getElementById('search-id-input'); if (input) input.value = ''; };

window.createNewChat = async function() {
  const input = document.getElementById('search-id-input');
  if (!input) return;
  const targetId = input.value.trim();
  if (targetId === myProfile.id) return alert('Это ваш ID.');
  input.disabled = true;
  try {
    const { data: profile, error: profileError } = await db.from('profiles').select('*').eq('short_id', targetId).single();
    if (profileError || !profile) { input.disabled = false; return alert('Профиль не найден.'); }
    const { data: existing } = await db.from('chats').select('*').or(`and(user1_id.eq.${myProfile.id},user2_id.eq.${targetId}),and(user1_id.eq.${targetId},user2_id.eq.${myProfile.id})`).maybeSingle();
    if (existing) { input.disabled = false; alert('Чат уже существует.'); closeModal(); return; }
    const { data: newChat, error: chatError } = await db.from('chats').insert([{ user1_id: myProfile.id, user2_id: targetId }]).select().single();
    if (chatError) { input.disabled = false; return alert('Ошибка: ' + chatError.message); }
    await db.from('messages').insert([{ username: 'Система', content: `Создан чат с ${profile.username}`, chat_id: newChat.id, sender_id: 'system' }]);
    alert(`Чат с ${profile.username} создан.`);
    closeModal(); loadChatList();
  } catch (e) { alert('Ошибка: ' + e.message); }
  input.disabled = false;
};

// ================= СООБЩЕНИЯ =================
const messagesDiv = document.getElementById('messages');
const messageInput = document.getElementById('message-input');
const sendBtn = document.getElementById('send-btn');
const chatTitleCount = document.getElementById('chat-title-count');

function getPlural(num, forms) {
  let n = Math.abs(num) % 100; let n1 = n % 10;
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
  messagesDiv.innerHTML = ''; lastMessageId = 0;
  let q = db.from('messages').select('*').order('created_at', { ascending: true });
  q = currentChatId === 'global' ? q.is('chat_id', null) : q.eq('chat_id', currentChatId);
  const { data } = await q;
  if (data) {
    const { data: profs } = await db.from('profiles').select('short_id, username');
    const map = {}; profs?.forEach(p => map[p.short_id] = p.username);
    messageCount = data.filter(m => m.username !== 'Система').length; updateTitle();
    data.forEach(msg => { if (msg.sender_id && map[msg.sender_id]) msg.username = map[msg.sender_id]; addMessageToScreen(msg); if (msg.id > lastMessageId) lastMessageId = msg.id; });
  }
}

function addMessageToScreen(msg, isNew = false) {
  if (!messagesDiv) return;
  if (document.querySelector(`[data-msg-id="${msg.id}"]`)) return;
  const el = document.createElement('div'); el.dataset.msgId = msg.id;
  if (msg.username === 'Система') { el.classList.add('message', 'system'); el.innerText = msg.content; }
  else {
    el.classList.add('message');
    if (msg.sender_id === myProfile.id) el.classList.add('own');
    el.addEventListener('touchstart', handleTouchStart, { passive: true });
    el.addEventListener('touchmove', handleTouchMove, { passive: true });
    el.addEventListener('touchend', handleTouchEnd, { passive: true });
    let timeHtml = msg.created_at ? `<span class="time">${String(new Date(msg.created_at).getHours()).padStart(2,'0')}:${String(new Date(msg.created_at).getMinutes()).padStart(2,'0')}</span>` : '';
    let replyHtml = msg.reply_text ? `<div class="reply-quote">${msg.reply_text}</div>` : '';
    el.innerHTML = `<div class="sender">${msg.username}</div>${replyHtml}<div>${msg.content}</div>${timeHtml}`;
    if (isNew && msg.sender_id !== myProfile.id) { messageCount++; updateTitle(); if (document.hidden) document.title = `(1) Новое сообщение | AirNet`; }
  }
  messagesDiv.appendChild(el); messagesDiv.scrollTop = messagesDiv.scrollHeight;
}

async function sendMessage() {
  if (!messageInput || !myProfile) return;
  const content = messageInput.value.trim(); if (!content) return;
  let msgData = { username: myProfile.name, content, chat_id: currentChatId === 'global' ? null : currentChatId, sender_id: myProfile.id };
  if (replyTo) { msgData.reply_text = `${replyTo.username}: ${replyTo.content.substring(0,20)}...`; cancelReply(); }
  if (sendBtn) sendBtn.disabled = true;
  const { error, data } = await db.from('messages').insert([msgData]).select().single();
  if (!error && data) { messageInput.value = ''; messageCount++; updateTitle(); addMessageToScreen(data); }
  if (sendBtn) sendBtn.disabled = false;
}

// ================= ПОДПИСКА =================
function subscribeToNewMessages() {
  db.channel('public:messages').on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, payload => {
    if (payload.eventType === 'INSERT') {
      const newMsg = payload.new; const msgChatId = newMsg.chat_id || 'global';
      if (msgChatId == currentChatId && document.getElementById('screen-chat-room').classList.contains('active')) {
        addMessageToScreen(newMsg, true); if (newMsg.id > lastMessageId) lastMessageId = newMsg.id; markChatAsRead(msgChatId);
      } else if (newMsg.sender_id !== myProfile.id) { const b = document.getElementById(`badge-${msgChatId}`); if (b) b.style.display = 'flex'; }
    }
    if (!document.getElementById('screen-chat-room').classList.contains('active')) loadChatList();
  }).subscribe();
  db.channel('public:chats').on('postgres_changes', { event: '*', schema: 'public', table: 'chats' }, () => loadChatList()).subscribe();
}

function startPolling() {
  setInterval(async () => {
    if (document.getElementById('screen-chat-room').classList.contains('active')) {
      let q = db.from('messages').select('*').gt('id', lastMessageId).order('created_at', { ascending: true });
      q = currentChatId === 'global' ? q.is('chat_id', null) : q.eq('chat_id', currentChatId);
      const { data } = await q;
      if (data) data.forEach(m => { addMessageToScreen(m, true); if (m.id > lastMessageId) lastMessageId = m.id; });
    }
  }, 3000);
}

let touchStartX = 0; let currentSwipeElement = null;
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

window.onload = () => {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(e => console.log(e));
  document.getElementById('message-input')?.addEventListener('keypress', (e) => { if (e.key === 'Enter') document.getElementById('send-btn').click(); });
  document.getElementById('send-btn')?.addEventListener('click', sendMessage);
  initProfile().then(() => {
    loadChatList();
    document.getElementById('screen-chats').classList.add('active');
    document.getElementById('bottom-nav').style.display = 'flex';
    subscribeToNewMessages();
    startPolling();
  });
};
