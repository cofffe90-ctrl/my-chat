const SUPABASE_URL = 'https://dqhdhodpbylhdxsaycbu.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_1tDzjfbvBbIcgvmyWG7hQA_9ApoTLei'; 

const db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
let myProfile = null;

// --- АВТОРИЗАЦИЯ ---

// Генератор свободного ID
document.getElementById('generate-id-btn').addEventListener('click', async () => {
  const btn = document.getElementById('generate-id-btn');
  const input = document.getElementById('auth-id-input');
  
  btn.disabled = true;
  btn.innerText = '⏳'; // Показываем загрузку

  let isFree = false;
  let randomId = '';

  // Крутим цикл, пока не найдем свободный ID
  while (!isFree) {
    randomId = Math.floor(1000 + Math.random() * 9000).toString();
    const { data } = await db.from('profiles').select('short_id').eq('short_id', randomId);
    
    if (!data || data.length === 0) {
      isFree = true;
    }
  }

  input.value = randomId;
  btn.disabled = false;
  btn.innerText = '🎲';
});

// Вход
document.getElementById('login-btn').addEventListener('click', async () => {
  const id = document.getElementById('auth-id-input').value.trim();
  const password = document.getElementById('auth-password-input').value.trim();
  
  if (id.length !== 4 || !password) {
    return alert('ID должен состоять из 4 цифр, и пароль не должен быть пустым.');
  }

  const fakeEmail = `${id}@airnet.local`;

  const { data, error } = await db.auth.signInWithPassword({
    email: fakeEmail,
    password: password,
  });

  if (error) {
    alert('Неверный ID или пароль. Попробуйте снова.');
  } else {
    await loadProfile(data.user.id, id);
    enterApp();
  }
});

// Регистрация
document.getElementById('register-btn').addEventListener('click', async () => {
  const id = document.getElementById('auth-id-input').value.trim();
  const password = document.getElementById('auth-password-input').value.trim();
  
  if (id.length !== 4 || !password) {
    return alert('ID должен состоять из 4 цифр, и пароль не должен быть пустым.');
  }

  const fakeEmail = `${id}@airnet.local`;

  const { data: authData, error: authError } = await db.auth.signUp({
    email: fakeEmail,
    password: password,
  });

  if (authError) {
    if (authError.message.includes('already registered')) {
      alert('Этот ID уже занят. Нажмите на кубик 🎲, чтобы подобрать свободный.');
    } else {
      alert('Ошибка регистрации: ' + authError.message);
    }
    return;
  }

  if (authData.user) {
    await db.from('profiles').insert([{
      id: authData.user.id,
      short_id: id,
      username: 'Аноним',
    }]);
    
    alert('Аккаунт создан! Добро пожаловать.');
    await loadProfile(authData.user.id, id);
    enterApp();
  }
});

async function loadProfile(userId, shortId) {
  const { data: profile } = await db.from('profiles').select('*').eq('id', userId).single();
  
  if (profile) {
    myProfile = { id: profile.short_id, name: profile.username };
  } else {
    myProfile = { id: shortId, name: 'Аноним' };
    await db.from('profiles').insert([{ id: userId, short_id: shortId, username: 'Аноним' }]);
  }
  
  localStorage.setItem('airnet_profile_v1', JSON.stringify(myProfile));
  
  document.getElementById('profile-id').innerText = myProfile.id;
  document.getElementById('profile-display-name').innerText = myProfile.name;
  document.getElementById('profile-name-input').value = myProfile.name;
}

function enterApp() {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById('screen-chats').classList.add('active');
  document.getElementById('bottom-nav').style.display = 'flex';
  
  loadMessages();
  subscribeToNewMessages();
}

async function logout() {
  await db.auth.signOut();
  myProfile = null;
  localStorage.removeItem('airnet_profile_v1');
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById('screen-auth').classList.add('active');
  document.getElementById('bottom-nav').style.display = 'none';
}

async function checkSession() {
  const { data: { session } } = await db.auth.getSession();
  
  if (session) {
    const { data: profile } = await db.from('profiles').select('*').eq('id', session.user.id).single();
    if (profile) {
      myProfile = { id: profile.short_id, name: profile.username };
      localStorage.setItem('airnet_profile_v1', JSON.stringify(myProfile));
      document.getElementById('profile-id').innerText = myProfile.id;
      document.getElementById('profile-display-name').innerText = myProfile.name;
      document.getElementById('profile-name-input').value = myProfile.name;
      
      enterApp();
    }
  } else {
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById('screen-auth').classList.add('active');
  }
}


// --- ОСТАЛЬНОЙ КОД (ЧАТ, НАВИГАЦИЯ, СВАЙПЫ) ---
function switchTab(tab) {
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
  document.getElementById(tab === 'chats' ? 'nav-chats' : 'nav-profile').classList.add('active');
}

function openChat() {
  document.getElementById('screen-chats').classList.remove('active');
  document.getElementById('screen-chat-room').classList.add('active');
  setTimeout(() => { document.getElementById('messages').scrollTop = document.getElementById('messages').scrollHeight; }, 300);
}

const messagesDiv = document.getElementById('messages');
const messageInput = document.getElementById('message-input');
const sendBtn = document.getElementById('send-btn');
const chatTitle = document.getElementById('chat-title');
let replyTo = null;
let messageCount = 0;

function getPlural(num, forms) {
  let n = Math.abs(num) % 100; let n1 = n % 10;
  if (n > 10 && n < 20) return forms[2];
  if (n1 > 1 && n1 < 5) return forms[1];
  if (n1 === 1) return forms[0];
  return forms[2];
}
function updateTitle() {
  chatTitle.innerText = `${messageCount} ${getPlural(messageCount, ['сообщение', 'сообщения', 'сообщений'])}`;
}

async function loadMessages() {
  const { data } = await db.from('messages').select('*').order('created_at', { ascending: true });
  if (data) {
    messageCount = data.filter(m => m.username !== 'Система').length;
    updateTitle();
    data.forEach(msg => addMessageToScreen(msg));
  }
}

function addMessageToScreen(msg, isNew = false) {
  const msgElement = document.createElement('div');
  if (msg.username === 'Система') {
    msgElement.classList.add('message', 'system');
    msgElement.innerText = msg.content;
  } else {
    msgElement.classList.add('message');
    if (msg.username === myProfile.name) msgElement.classList.add('own');
    
    msgElement.addEventListener('touchstart', handleTouchStart, {passive: true});
    msgElement.addEventListener('touchmove', handleTouchMove, {passive: true});
    msgElement.addEventListener('touchend', handleTouchEnd, {passive: true});
    
    let replyHtml = msg.reply_text ? `<div style="font-size:0.8em; color:rgba(0,0,0,0.5); border-left:2px solid #fff; padding-left:5px; margin-bottom:5px;">${msg.reply_text}</div>` : '';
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
  let msgData = { username: myProfile.name, content: content };
  if (replyTo) { msgData.reply_text = `${replyTo.username}: ${replyTo.content.substring(0, 20)}...`; cancelReply(); }
  sendBtn.disabled = true;
  const { error } = await db.from('messages').insert([msgData]);
  if (!error) { messageInput.value = ''; messageCount++; updateTitle(); }
  sendBtn.disabled = false;
}

function subscribeToNewMessages() {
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
    const sender = currentSwipeElement.querySelector('.sender').innerText;
    const content = currentSwipeElement.innerText.replace(sender, '').trim();
    setReply({ username: sender, content: content });
  }
  currentSwipeElement = null;
}
function setReply(msg) { replyTo = msg; document.getElementById('reply-box').style.display = 'flex'; document.getElementById('reply-name').innerText = msg.username; document.getElementById('reply-text').innerText = msg.content; messageInput.focus(); }
function cancelReply() { replyTo = null; document.getElementById('reply-box').style.display = 'none'; }

document.addEventListener("visibilitychange", () => { if (!document.hidden) document.title = "AirNet"; });

document.getElementById('save-name-btn').addEventListener('click', async () => {
  const newName = document.getElementById('profile-name-input').value.trim();
  if (!newName) return;
  myProfile.name = newName;
  document.getElementById('profile-display-name').innerText = newName;
  const { data: { user } } = await db.auth.getUser();
  await db.from('profiles').update({ username: newName }).eq('id', user.id);
  alert('Имя успешно изменено!');
});

window.onload = () => {
  checkSession();
  sendBtn.addEventListener('click', sendMessage);
  messageInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') sendMessage(); });
};
