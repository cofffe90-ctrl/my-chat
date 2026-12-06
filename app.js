const SUPABASE_URL = 'https://dqhdhodpbylhdxsaycbu.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_1tDzjfbvBbIcgvmyWG7hQA_9ApoTLei'; 

const db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// --- УПРАВЛЕНИЕ ПРОФИЛЕМ ---
let myProfile = JSON.parse(localStorage.getItem('airnet_profile_v1'));

async function initProfile() {
  // 1. Если в localStorage нет профиля — создаем локально
  if (!myProfile) {
    const randomId = Math.floor(1000 + Math.random() * 9000).toString();
    myProfile = { id: randomId, name: 'Аноним' };
    localStorage.setItem('airnet_profile_v1', JSON.stringify(myProfile));
  }
  
  // 2. Обновляем интерфейс
  document.getElementById('profile-id').innerText = myProfile.id;
  document.getElementById('profile-display-name').innerText = myProfile.name;
  document.getElementById('profile-name-input').value = myProfile.name;

  // 3. АВТОМАТИЧЕСКАЯ ПРОВЕРКА В БАЗЕ
  try {
    const { data, error } = await db.from('profiles').select('*').eq('short_id', myProfile.id);
    
    if (error) {
      console.error("Ошибка проверки профиля:", error);
      return;
    }

    if (!data || data.length === 0) {
      // Профиля нет в базе — создаем!
      console.log("Профиль не найден в базе, создаю...");
      await db.from('profiles').insert([{ short_id: myProfile.id, username: myProfile.name }]);
    } else {
      // Профиль есть — если имя изменилось на другом устройстве, синхронизируем
      if (data[0].username !== myProfile.name) {
        myProfile.name = data[0].username;
        localStorage.setItem('airnet_profile_v1', JSON.stringify(myProfile));
        document.getElementById('profile-display-name').innerText = myProfile.name;
        document.getElementById('profile-name-input').value = myProfile.name;
      }
    }
  } catch (e) {
    console.error("Ошибка при работе с базой:", e);
  }
}

document.getElementById('save-name-btn').addEventListener('click', async () => {
  const newName = document.getElementById('profile-name-input').value.trim();
  if (!newName) return;
  
  myProfile.name = newName;
  localStorage.setItem('airnet_profile_v1', JSON.stringify(myProfile));
  document.getElementById('profile-display-name').innerText = newName;
  
  // Обновляем или создаем в базе
  try {
    const { data } = await db.from('profiles').select('*').eq('short_id', myProfile.id);
    if (data && data.length > 0) {
      await db.from('profiles').update({ username: newName }).eq('short_id', myProfile.id);
    } else {
      await db.from('profiles').insert([{ short_id: myProfile.id, username: newName }]);
    }
    alert('Имя успешно изменено!');
  } catch (e) {
    alert('Ошибка сохранения: ' + e.message);
  }
});


// --- НАВИГАЦИЯ ---
function switchTab(tab) {
  const chatRoom = document.getElementById('screen-chat-room');
  const chatsScreen = document.getElementById('screen-chats');
  const profileScreen = document.getElementById('screen-profile');

  if (chatRoom.classList.contains('active')) chatRoom.classList.remove('active');

  if (tab === 'chats') {
    profileScreen.classList.remove('active'); 
    chatsScreen.classList.add('active'); 
  } else if (tab === 'profile') {
    chatsScreen.classList.remove('active'); 
    profileScreen.classList.add('active'); 
  }

  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById(tab === 'chats' ? 'nav-chats' : 'nav-profile').classList.add('active');
}

function openChat() {
  document.getElementById('screen-chats').classList.remove('active');
  document.getElementById('screen-chat-room').classList.add('active');
  setTimeout(() => {
    document.getElementById('messages').scrollTop = document.getElementById('messages').scrollHeight;
  }, 300);
}


// --- МОДАЛЬНОЕ ОКНО ---
const modal = document.getElementById('new-chat-modal');
document.getElementById('new-chat-btn').addEventListener('click', () => { modal.style.display = 'flex'; });

function closeModal() {
  modal.style.opacity = '0';
  setTimeout(() => {
    modal.style.display = 'none';
    modal.style.opacity = '1';
    document.getElementById('search-id-input').value = '';
  }, 200);
}

async function createNewChat() {
  const targetId = document.getElementById('search-id-input').value.trim();
  if (targetId === myProfile.id) {
    alert('Это ваш собственный ID. Нельзя создать чат с самим собой.');
    return;
  }

  const { data } = await db.from('profiles').select('*').eq('short_id', targetId);
  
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
    if (msg.username === myProfile.name) {
      msgElement.classList.add('own');
    }
    
    msgElement.addEventListener('touchstart', handleTouchStart, {passive: true});
    msgElement.addEventListener('touchmove', handleTouchMove, {passive: true});
    msgElement.addEventListener('touchend', handleTouchEnd, {passive: true});
    msgElement.addEventListener('dblclick', () => setReply(msg));

    let replyHtml = '';
    if (msg.reply_text) {
      replyHtml = `<div class="reply-quote">${msg.reply_text}</div>`;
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
  }

  sendBtn.disabled = true;
  
  const { error } = await db.from('messages').insert([msgData]);
  
  if (!error) {
    messageInput.value = '';
    cancelReply(); 
    messageCount++; 
    updateTitle();

    addMessageToScreen({ 
      username: myProfile.name, 
      content: content, 
      reply_text: msgData.reply_text 
    });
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

// --- АНИМАЦИЯ СВАЙПА ---
let touchStartX = 0;
let currentSwipeElement = null;

function handleTouchStart(e) {
  touchStartX = e.changedTouches[0].screenX;
  currentSwipeElement = e.target.closest('.message');
  if (currentSwipeElement) currentSwipeElement.style.transition = 'none';
}

function handleTouchMove(e) {
  if (!currentSwipeElement) return;
  const currentX = e.changedTouches[0].screenX;
  const deltaX = currentX - touchStartX;
  
  if (deltaX < 0 && deltaX > -80) {
    currentSwipeElement.style.transform = `translateX(${deltaX}px)`;
  }
}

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

window.onload = () => {
  // Сначала проверяем/создаем профиль, и только потом грузим сообщения
  initProfile().then(() => {
    loadMessages();
    subscribeToNewMessages();
  });
  
  sendBtn.addEventListener('click', sendMessage);
  messageInput.addEventListener('keypress', (e) => { if (e.key === 'Enter') sendMessage(); });
  
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById('screen-chats').classList.add('active');
  document.getElementById('bottom-nav').style.display = 'flex';
};
