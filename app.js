const SUPABASE_URL = 'https://dqhdhodpbylhdxsaycbu.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_1tDzjfbvBbIcgvmyWG7hQA_9ApoTLei'; 

const db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
let myProfile = null;

// --- ЗАЩИТА ОТ ЗАВИСАНИЯ ---
async function withTimeout(promise, ms = 8000) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error('Нет связи с сервером (таймаут). Включите VPN или проверьте интернет.')), ms))
  ]);
}

// --- БЕЗОПАСНОЕ НАВЕШИВАНИЕ СОБЫТИЙ ---
function on(id, event, fn) {
  const el = document.getElementById(id);
  if (el) el.addEventListener(event, fn);
}

// --- НАВИГАЦИЯ ---
function showScreen(screenId) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  const target = document.getElementById(screenId);
  if (target) target.classList.add('active');
  const loginErr = document.getElementById('login-error');
  const regErr = document.getElementById('register-error');
  if (loginErr) loginErr.innerText = '';
  if (regErr) regErr.innerText = '';
}

on('go-to-register-btn', 'click', () => showScreen('screen-register'));
on('go-to-login-btn', 'click', () => showScreen('screen-login'));

// --- ВХОД ---
on('login-btn', 'click', async () => {
  const id = document.getElementById('login-id-input').value.trim();
  const password = document.getElementById('login-password-input').value.trim();
  const errorDiv = document.getElementById('login-error');
  errorDiv.innerText = '';

  if (id.length !== 4 || !password) { errorDiv.innerText = 'Заполните ID (4 цифры) и пароль.'; return; }

  const fakeEmail = `${id}@airnet.local`;
  try {
    const { data, error } = await withTimeout(db.auth.signInWithPassword({ email: fakeEmail, password: password }));
    if (error) { errorDiv.innerText = 'Неверный ID или пароль.'; } 
    else { await loadProfile(data.user.id, id); enterApp(); }
  } catch (e) { errorDiv.innerText = e.message; }
});

// --- РЕГИСТРАЦИЯ ---
on('generate-id-btn', 'click', async () => {
  const btn = document.getElementById('generate-id-btn');
  const input = document.getElementById('register-id-input');
  btn.disabled = true; btn.innerText = 'Ищем...';
  let isFree = false, randomId = '';
  try {
    while (!isFree) {
      randomId = Math.floor(1000 + Math.random() * 9000).toString();
      const { data } = await withTimeout(db.from('profiles').select('short_id').eq('short_id', randomId));
      if (!data || data.length === 0) isFree = true;
    }
    input.value = randomId;
    document.getElementById('register-error').innerText = '';
  } catch (e) { document.getElementById('register-error').innerText = e.message; } 
  finally { btn.disabled = false; btn.innerText = 'Подобрать свободный ID'; }
});

on('register-btn', 'click', async () => {
  const id = document.getElementById('register-id-input').value.trim();
  const password = document.getElementById('register-password-input').value.trim();
  const errorDiv = document.getElementById('register-error');
  errorDiv.innerText = '';

  if (id.length !== 4 || !password) { errorDiv.innerText = 'Придумайте ID (4 цифры) и пароль.'; return; }
  const fakeEmail = `${id}@airnet.local`;

  try {
    const { data: authData, error: authError } = await withTimeout(db.auth.signUp({ email: fakeEmail, password: password }));
    if (authError) {
      if (authError.message.includes('already registered') || authError.message.includes('User already registered')) errorDiv.innerText = 'Этот ID уже занят. Нажмите «Подобрать свободный ID».';
      else errorDiv.innerText = 'Ошибка: ' + authError.message;
      return;
    }
    if (authData.user) {
      await withTimeout(db.from('profiles').insert([{ id: authData.user.id, short_id: id, username: 'Аноним' }]));
      alert('Аккаунт создан! Добро пожаловать.');
      await loadProfile(authData.user.id, id);
      enterApp();
    } else { errorDiv.innerText = 'Ошибка: Проверьте настройки Supabase (Confirm email).'; }
  } catch (e) { errorDiv.innerText = e.message; }
});

// --- ПРОФИЛЬ ---
async function loadProfile(userId, shortId) {
  try {
    const { data: profile } = await withTimeout(db.from('profiles').select('*').eq('id', userId).single());
    if (profile) { myProfile = { id: profile.short_id, name: profile.username }; } 
    else {
      myProfile = { id: shortId, name: 'Аноним' };
      await withTimeout(db.from('profiles').insert([{ id: userId, short_id: shortId, username: 'Аноним' }]));
    }
    const pId = document.getElementById('profile-id');
    const pName = document.getElementById('profile-display-name');
    const pInput = document.getElementById('profile-name-input');
    if (pId) pId.innerText = myProfile.id;
    if (pName) pName.innerText = myProfile.name;
    if (pInput) pInput.value = myProfile.name;
  } catch (e) { console.error('Profile error', e); }
}

function enterApp() {
  showScreen('screen-chats');
  const nav = document.getElementById('bottom-nav');
  if (nav) nav.style.display = 'flex';
  loadMessages();
  subscribeToNewMessages();
}

async function checkSession() {
  try {
    const { data: { session } } = await withTimeout(db.auth.getSession());
    if (session) {
      const { data: profile } = await withTimeout(db.from('profiles').select('*').eq('id', session.user.id).single());
      if (profile) {
        myProfile = { id: profile.short_id, name: profile.username };
        const pId = document.getElementById('profile-id');
        const pName = document.getElementById('profile-display-name');
        const pInput = document.getElementById('profile-name-input');
        if (pId) pId.innerText = myProfile.id;
        if (pName) pName.innerText = myProfile.name;
        if (pInput) pInput.value = myProfile.name;
        enterApp();
      } else { await db.auth.signOut(); showScreen('screen-login'); document.getElementById('bottom-nav').style.display = 'none'; }
    } else { showScreen('screen-login'); document.getElementById('bottom-nav').style.display = 'none'; }
  } catch (e) {
    console.error('Session check failed:', e.message);
    showScreen('screen-login');
    const nav = document.getElementById('bottom-nav');
    if (nav) nav.style.display = 'none';
    const err = document.getElementById('login-error');
    if (err) err.innerText = 'Нет связи с сервером. Включите VPN или проверьте интернет.';
  }
}

// --- ЧАТ ---
function switchTab(tab) {
  const chatRoom = document.getElementById('screen-chat-room');
  const chatsScreen = document.getElementById('screen-chats');
  const profileScreen = document.getElementById('screen-profile');
  if (chatRoom && chatRoom.classList.contains('active')) chatRoom.classList.remove('active');
  if (tab === 'chats') { if(profileScreen) profileScreen.classList.remove('active'); if(chatsScreen) chatsScreen.classList.add('active'); } 
  else { if(chatsScreen) chatsScreen.classList.remove('active'); if(profileScreen) profileScreen.classList.add('active'); }
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  const activeTab = document.getElementById(tab === 'chats' ? 'nav-chats' : 'nav-profile');
  if (activeTab) activeTab.classList.add('active');
}

function openChat() {
  const chatsScreen = document.getElementById('screen-chats');
  const chatRoom = document.getElementById('screen-chat-room');
  if (chatsScreen) chatsScreen.classList.remove('active');
  if (chatRoom) chatRoom.classList.add('active');
  setTimeout(() => { 
    const msgs = document.getElementById('messages');
    if(msgs) msgs.scrollTop = msgs.scrollHeight; 
  }, 300);
}

const messagesDiv = document.getElementById('messages');
const messageInput = document.getElementById('message-input');
const sendBtn = document.getElementById('send-btn');
const chatTitle = document.getElementById('chat-title');
let replyTo = null;
let messageCount = 0;

function getPlural(num, forms) { let n = Math.abs(num) % 100; let n1 = n % 10; if (n > 10 && n < 20) return forms[2]; if (n1 > 1 && n1 < 5) return forms[1]; if (n1 === 1) return forms[0]; return forms[2]; }
function updateTitle() { if(chatTitle) chatTitle.innerText = `${messageCount} ${getPlural(messageCount, ['сообщение', 'сообщения', 'сообщений'])}`; }

async function loadMessages() {
  try {
    const { data } = await withTimeout(db.from('messages').select('*').order('created_at', { ascending: true }));
    if (data) {
      messageCount = data.filter(m => m.username !== 'Система').length;
      updateTitle();
      data.forEach(msg => addMessageToScreen(msg));
    }
  } catch (e) { console.error('Load messages failed', e); }
}

function addMessageToScreen(msg, isNew = false) {
  const msgElement = document.createElement('div');
  if (msg.username === 'Система') { msgElement.classList.add('message', 'system'); msgElement.innerText = msg.content; } 
  else {
    msgElement.classList.add('message');
    if (myProfile && msg.username === myProfile.name) msgElement.classList.add('own');
    msgElement.addEventListener('touchstart', handleTouchStart, {passive: true});
    msgElement.addEventListener('touchmove', handleTouchMove, {passive: true});
    msgElement.addEventListener('touchend', handleTouchEnd, {passive: true});
    let replyHtml = msg.reply_text ? `<div style="font-size:0.8em; color:rgba(0,0,0,0.5); border-left:2px solid #fff; padding-left:5px; margin-bottom:5px;">${msg.reply_text}</div>` : '';
    msgElement.innerHTML = `<div class="sender">${msg.username}</div>${replyHtml}<div>${msg.content}</div>`;
    if (isNew && myProfile && msg.username !== myProfile.name) {
      messageCount++; updateTitle();
      if (document.hidden) document.title = `(1) Новое сообщение | AirNet`;
    }
  }
  if (messagesDiv) {
    messagesDiv.appendChild(msgElement);
    messagesDiv.scrollTop = messagesDiv.scrollHeight;
  }
}

async function sendMessage() {
  const content = messageInput.value.trim();
  if (!content || !myProfile) return;
  let msgData = { username: myProfile.name, content: content };
  if (replyTo) { msgData.reply_text = `${replyTo.username}: ${replyTo.content.substring(0, 20)}...`; cancelReply(); }
  sendBtn.disabled = true;
  try {
    const { error } = await withTimeout(db.from('messages').insert([msgData]));
    if (!error) { messageInput.value = ''; messageCount++; updateTitle(); }
  } catch (e) { alert(e.message); }
  sendBtn.disabled = false;
}

function subscribeToNewMessages() {
  if (!myProfile) return;
  db.channel('public:messages').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, payload => {
    if (payload.new.username !== myProfile.name) addMessageToScreen(payload.new, true);
  }).subscribe();
}

let touchStartX = 0; let currentSwipeElement = null;
function handleTouchStart(e) { touchStartX = e.changedTouches[0].screenX; currentSwipeElement = e.target.closest('.message'); if (currentSwipeElement) currentSwipeElement.style.transition = 'none'; }
function handleTouchMove(e) { if (!currentSwipeElement) return; const deltaX = e.changedTouches[0].screenX - touchStartX; if (deltaX < 0 && deltaX > -80) currentSwipeElement.style.transform = `translateX(${deltaX}px)`; }
function handleTouchEnd(e) {
  if (!currentSwipeElement) return;
  const deltaX = e.changedTouches[0].screenX - touchStartX;
  currentSwipeElement.style.transition = 'transform 0.2s ease';
  currentSwipeElement.style.transform = 'translateX(0)';
  if (deltaX < -50) {
    const senderEl = currentSwipeElement.querySelector('.sender');
    if (senderEl) {
      const sender = senderEl.innerText;
      const content = currentSwipeElement.innerText.replace(sender, '').trim();
      setReply({ username: sender, content: content });
    }
  }
  currentSwipeElement = null;
}
function setReply(msg) { replyTo = msg; const rBox = document.getElementById('reply-box'); if(rBox) rBox.style.display = 'flex'; const rName = document.getElementById('reply-name'); if(rName) rName.innerText = msg.username; const rText = document.getElementById('reply-text'); if(rText) rText.innerText = msg.content; if(messageInput) messageInput.focus(); }
function cancelReply() { replyTo = null; const rBox = document.getElementById('reply-box'); if(rBox) rBox.style.display = 'none'; }

document.addEventListener("visibilitychange", () => { if (!document.hidden) document.title = "AirNet"; });

on('save-name-btn', 'click', async () => {
  const newName = document.getElementById('profile-name-input').value.trim();
  if (!newName) return;
  myProfile.name = newName;
  const pName = document.getElementById('profile-display-name');
  if (pName) pName.innerText = newName;
  try {
    const { data: { user } } = await withTimeout(db.auth.getUser());
    await withTimeout(db.from('profiles').update({ username: newName }).eq('id', user.id));
    alert('Имя успешно изменено!');
  } catch (e) { alert(e.message); }
});

// --- ЗАПУСК ---
window.onload = () => {
  checkSession();
  if (sendBtn) sendBtn.addEventListener('click', sendMessage);
  if (messageInput) messageInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') sendMessage(); });
};
