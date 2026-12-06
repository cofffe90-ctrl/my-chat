const SUPABASE_URL = 'https://dqhdhodpbylhdxsaycbu.supabase.co';
// ВСТАВЬ СЮДА СВОЙ КЛЮЧ!
const SUPABASE_ANON_KEY = 'sb_publishable_1tDzjfbvBbIcgvmyWG7hQA_9ApoTLei'; 

const supabase = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// --- УПРАВЛЕНИЕ ПРОФИЛЕМ ---
let myProfile = JSON.parse(localStorage.getItem('myProfile'));

function initProfile() {
  if (!myProfile) {
    const randomId = Math.floor(1000 + Math.random() * 9000).toString();
    myProfile = { id: randomId, name: 'Друг_' + randomId };
    localStorage.setItem('myProfile', JSON.stringify(myProfile));
    
    // Сохраняем в базу
    supabase.from('profiles').insert([{ short_id: myProfile.id, username: myProfile.name }]).then();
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
  
  await supabase.from('profiles').update({ username: newName }).eq('short_id', myProfile.id);
  alert('Имя успешно изменено!');
});


// --- НАВИГАЦИЯ ---
function switchTab(tab) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  
  if (tab === 'chats') {
    document.getElementById('screen-chats').classList.add('active');
    document.getElementById('nav-chats').classList.add('active');
  } else {
    document.getElementById('screen-profile').classList.add('active');
    document.getElementById('nav-profile').classList.add('active');
  }
}

function openChat() {
  document.getElementById('screen-chats').classList.remove('active');
  document.getElementById('screen-chat-room').classList.add('active');
  document.getElementById('bottom-nav').style.display = 'none'; 
  document.getElementById('messages').scrollTop = document.getElementById('messages').scrollHeight;
}

function goBack() {
  document.getElementById('screen-chat-room').classList.remove('active');
  document.getElementById('screen-chats').classList.add('active');
  document.getElementById('bottom-nav').style.display = 'flex';
}


// --- ЧАТ И СООБЩЕНИЯ ---
const messagesDiv = document.getElementById('messages');
const messageInput = document.getElementById('message-input');
const sendBtn = document.getElementById('send-btn');

async function loadMessages() {
  const { data, error } = await supabase.from('messages').select('*').order('created_at', { ascending: true });
  if (data) data.forEach(addMessageToScreen);
}

function addMessageToScreen(msg, isNew = false) {
  const msgElement = document.createElement('div');
  msgElement.classList.add('message');
  
  if (msg.username === myProfile.name) {
    msgElement.classList.add('own');
  }
  
  msgElement.innerHTML = `<div class="sender">${msg.username}</div><div>${msg.content}</div>`;
  messagesDiv.appendChild(msgElement);
  messagesDiv.scrollTop = messagesDiv.scrollHeight;

  if (isNew && msg.username !== myProfile.name) {
    if (document.hidden) {
      document.title = `(1) Новое сообщение | Мессенджер`;
    }
  }
}

async function sendMessage() {
  const content = messageInput.value.trim();
  if (!content) return;

  sendBtn.disabled = true;
  const { error } = await supabase.from('messages').insert([{ username: myProfile.name, content: content }]);
  
  if (!error) messageInput.value = '';
  else alert('Ошибка: ' + error.message);
  
  sendBtn.disabled = false;
}

function subscribeToNewMessages() {
  supabase.channel('public:messages').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, payload => {
    addMessageToScreen(payload.new, true);
  }).subscribe();
}

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    document.title = "Наш Мессенджер";
  }
});

initProfile();
loadMessages();
subscribeToNewMessages();
sendBtn.addEventListener('click', sendMessage);
messageInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') sendMessage(); });
