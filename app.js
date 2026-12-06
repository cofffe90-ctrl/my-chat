const SUPABASE_URL = 'https://dqhdhodpbylhdxsaycbu.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_1tDzjfbvBbIcgvmyWG7hQA_9ApoTLei'; 

const db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// --- УПРАВЛЕНИЕ ПРОФИЛЕМ ---
let myProfile = JSON.parse(localStorage.getItem('myProfile'));

function initProfile() {
  if (!myProfile) {
    const randomId = Math.floor(1000 + Math.random() * 9000).toString();
    myProfile = { id: randomId, name: 'Аноним' }; // Базовый ник
    localStorage.setItem('myProfile', JSON.stringify(myProfile));
    
    db.from('profiles').insert([{ short_id: myProfile.id, username: myProfile.name }]).then();
  }
  
  document.getElementById('profile-id').innerText = myProfile.id;
  document.getElementById('profile-display-name').innerText = myProfile.name;
  document.getElementById('profile-name-input').value = myProfile.name;
}

document.getElementById('save-name-btn').addEventListener('click', async () => {
  const newName = document.getElementById('profile-name-input').value.trim();
  if (!newName) return;
  
  myProfile.name = newName;
  localStorage.setItem('myProfile', JSON.stringify(myProfile));
  document.getElementById('profile-display-name').innerText = newName;
  
  await db.from('profiles').update({ username: newName }).eq('short_id', myProfile.id);
  alert('Имя успешно изменено!');
});


// --- НАВИГАЦИЯ ---
function switchTab(tab) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  
  if (tab === 'chats') {
    document.getElementById('screen-chats').classList.add('active');
    document.getElementById('nav-chats').classList.add('active');
    document.getElementById('screen-chat-room').classList.remove('active');
  } else {
    document.getElementById('screen-profile').classList.add('active');
    document.getElementById('nav-profile').classList.add('active');
  }
}

function openChat() {
  document.getElementById('screen-chats').classList.remove('active');
  document.getElementById('screen-chat-room').classList.add('active');
  document.getElementById('messages').scrollTop = document.getElementById('messages').scrollHeight;
}


// --- ВСПЛЫВАЮЩЕЕ ОКНО ---
const modal = document.getElementById('new-chat-modal');

document.getElementById('new-chat-btn').addEventListener('click', () => {
  modal.style.display = 'flex';
});

function closeModal() {
  modal.style.display = 'none';
  document.getElementById('search-id-input').value = '';
}

async function createNewChat() {
  const targetId = document.getElementById('search-id-input').value.trim();
  
  if (targetId === myProfile.id) {
    alert('Это ваш собственный ID. Нельзя создать чат с самим собой.');
    return;
  }

  const { data, error } = await db.from('profiles').select('*').eq('short_id', targetId);
  
  if (data && data.length > 0) {
    alert(`Профиль найден! Это: ${data[0].username}. (Личные чаты скоро появятся)`);
    closeModal();
  } else {
    alert('Профиль с таким ID не найден.');
  }
}


// --- ЧАТ И СООБЩЕНИЯ ---
const messagesDiv = document.getElementById('messages');
const messageInput = document.getElementById('message-input');
const sendBtn = document.getElementById('send-btn');
const chatTitle = document.getElementById('chat-title');

let replyTo = null;
let messageCount = 0;

// Правильные окончания (1 сообщение, 2 сообщения, 5 сообщений)
function getPlural(num, forms) {
  let n = Math.abs(num) % 100;
  let n1 = n % 10;
  if (n > 10 && n < 20) return forms[2];
  if (n1 > 1 && n1 < 5) return forms[1];
  if (n1 === 1) return forms[0];
  return forms[2];
}

function updateTitle() {
  const word = getPlural(messageCount, ['сообщение', 'сообщения', 'сообщений']);
  chatTitle.innerText = `${messageCount} ${word}`;
}

async function loadMessages() {
  const { data, error } = await db.from('messages').select('*').order('created_at', { ascending: true });
  if (data) {
    messageCount = data.filter(m => m.username !== 'Система').length;
    updateTitle();
    data.forEach(msg => addMessageToScreen(msg));
  }
}

function addMessageToScreen(msg, isNew = false) {
  const msgElement = document.createElement('div');
  msgElement.classList.add('message');
  
  if (msg.username === 'Система') {
    msgElement.classList.add('system');
    msgElement.innerHTML = `<div>${msg.content}</div>`;
  } else {
    if (msg.username === myProfile.name) {
      msgElement.classList.add('own');
    }
    
    msgElement.addEventListener('touchstart', handleTouchStart, {passive: true});
    msgElement.addEventListener('touchend', handleTouchEnd, {passive: true});
    msgElement.addEventListener('dblclick', () => setReply(msg));

    let replyHtml = '';
    if (msg.reply_text) {
      replyHtml = `<div style="font-size:0.8em; color:rgba(0,0,0,0.5); border-left:2px solid #fff; padding-left:5px; margin-bottom:5px;">${msg.reply_text}</div>`;
    }

    msgElement.innerHTML = `<div class="sender">${msg.username}</div>${replyHtml}<div>${msg.content}</div>`;
    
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
  const content = messageInput.value.trim();
  if (!content) return;

  let msgData = { username: myProfile.name, content: content };
  
  if (replyTo) {
    msgData.reply_text = `${replyTo.username}: ${replyTo.content.substring(0, 20)}...`;
    cancelReply();
  }

  sendBtn.disabled = true;
  const { error } = await db.from('messages').insert([msgData]);
  
  if (!error) {
    messageInput.value = '';
    messageCount++; 
    updateTitle();
  } else {
    alert('Ошибка: ' + error.message);
  }
  
  sendBtn.disabled = false;
}

function subscribeToNewMessages() {
  db.channel('public:messages').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, payload => {
    if (payload.new.username !== myProfile.name) {
      addMessageToScreen(payload.new, true);
    }
  }).subscribe();
}

// --- СВАЙП И ОТВЕТ ---
let touchStartX = 0;
let touchEndX = 0;

function handleTouchStart(e) { touchStartX = e.changedTouches[0].screenX; }

function handleTouchEnd(e) {
  touchEndX = e.changedTouches[0].screenX;
  if (touchStartX - touchEndX > 50) {
    const msgElement = e.target.closest('.message');
    if (msgElement) {
      const sender = msgElement.querySelector('.sender').innerText;
      const content = msgElement.innerText.replace(sender, '').trim();
      setReply({ username: sender, content: content });
    }
  }
}

function setReply(msg) {
  replyTo = msg;
  document.getElementById('reply-box').style.display = 'flex';
  document.getElementById('reply-name').innerText = msg.username;
  document.getElementById('reply-text').innerText = msg.content;
  messageInput.focus();
}

function cancelReply() {
  replyTo = null;
  document.getElementById('reply-box').style.display = 'none';
}

// --- ЗАПУСК ---
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) document.title = "AirNet";
});

initProfile();
loadMessages();
subscribeToNewMessages();
sendBtn.addEventListener('click', sendMessage);
messageInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') sendMessage(); });
