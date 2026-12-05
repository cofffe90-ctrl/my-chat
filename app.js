const SUPABASE_URL = 'https://dqhdhodpbylhdxsaycbu.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_1tDzjfbvBbIcgvmyWG7hQA_9ApoTLei';

const db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const messagesDiv = document.getElementById('messages');
const messageInput = document.getElementById('message-input');
const sendBtn = document.getElementById('send-btn');
const usernameInput = document.getElementById('username');
const messageCount = document.getElementById('message-count');
const replyPreview = document.getElementById('reply-preview');
const replyText = replyPreview.querySelector('.reply-text');
const cancelReplyBtn = document.getElementById('cancel-reply');

let totalMessages = 0;
let replyTo = null;
let userName = '';

// ---------- Имя пользователя ----------
async function loadUser() {
  const saved = localStorage.getItem('chat_username');
  const firstVisit = localStorage.getItem('chat_visited');

  if (saved) {
    userName = saved;
  } else {
    userName = await getNextGuestName();
    localStorage.setItem('chat_username', userName);
  }
  usernameInput.value = userName;

  usernameInput.addEventListener('input', () => {
    const val = usernameInput.value.trim() || 'Аноним';
    userName = val;
    localStorage.setItem('chat_username', val);
  });

  if (!firstVisit) {
    localStorage.setItem('chat_visited', '1');
    announceJoin(userName);
  }
}

// Получаем следующий номер гостя из базы
async function getNextGuestName() {
  const { data, error } = await db
    .from('messages')
    .select('username')
    .like('username', 'Гость%');

  if (error || !data) return 'Гость0001';

  let max = 0;
  data.forEach((row) => {
    const match = row.username.match(/^Гость(\d+)$/);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > max) max = num;
    }
  });
  const next = String(max + 1).padStart(4, '0');
  return 'Гость' + next;
}

async function announceJoin(name) {
  const { error } = await db.from('messages').insert([{
    username: 'system',
    content: `${name} присоединился к чату`,
    reply_to: null,
  }]);
  if (error) console.error('Ошибка announceJoin:', error);
}

// ---------- Счётчик ----------
function updateCount() {
  messageCount.textContent = totalMessages + ' сообщений';
}

// ---------- Добавление сообщения ----------
function addMessageToScreen(msg) {
  if (msg.username === 'system') {
    const sys = document.createElement('div');
    sys.classList.add('system-message');
    sys.textContent = msg.content;
    messagesDiv.appendChild(sys);
    messagesDiv.scrollTop = messagesDiv.scrollHeight;
    return;
  }

  const msgElement = document.createElement('div');
  msgElement.classList.add('message');
  msgElement.dataset.id = msg.id;
  msgElement.dataset.username = msg.username;
  msgElement.dataset.content = msg.content;

  if (msg.username === userName) msgElement.classList.add('own');

  if (msg.reply_to) {
    const quote = document.createElement('div');
    quote.className = 'reply-quote';
    quote.textContent = msg.reply_to;
    msgElement.appendChild(quote);
  }

  const sender = document.createElement('div');
  sender.className = 'sender';
  sender.textContent = msg.username;

  const text = document.createElement('div');
  text.textContent = msg.content;

  msgElement.appendChild(sender);
  msgElement.appendChild(text);
  messagesDiv.appendChild(msgElement);

  attachSwipeReply(msgElement, msg);
  messagesDiv.scrollTop = messagesDiv.scrollHeight;
}

// ---------- Свайп влево ----------
function attachSwipeReply(el, msg) {
  if (msg.username === 'system') return;
  let startX = 0, startY = 0, swiping = false;

  el.addEventListener('touchstart', (e) => {
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
    swiping = false;
    el.style.transition = 'none';
  }, { passive: true });

  el.addEventListener('touchmove', (e) => {
    const dx = e.touches[0].clientX - startX;
    const dy = e.touches[0].clientY - startY;
    if (Math.abs(dx) > Math.abs(dy) && dx < 0) {
      swiping = true;
      const shift = Math.max(dx, -80);
      el.style.transform = `translateX(${shift}px)`;
    }
  }, { passive: true });

  el.addEventListener('touchend', () => {
    el.style.transition = 'transform 0.15s ease';
    if (swiping && parseFloat(el.style.transform.replace(/[^-\d.]/g, '')) < -50) {
      setReply(msg);
    }
    el.style.transform = 'translateX(0)';
  });
}

function setReply(msg) {
  replyTo = { username: msg.username, content: msg.content };
  replyText.textContent = `Ответ: ${msg.username} — ${msg.content}`;
  replyPreview.classList.add('show');
  messageInput.focus();
}

function clearReply() {
  replyTo = null;
  replyPreview.classList.remove('show');
}
cancelReplyBtn.addEventListener('click', clearReply);

// ---------- Загрузка ----------
async function loadMessages() {
  const { data, error } = await db
    .from('messages')
    .select('*')
    .order('created_at', { ascending: true });

  if (error) { console.error('Ошибка загрузки:', error); return; }
  totalMessages = 0;
  data.forEach((msg) => { addMessageToScreen(msg); totalMessages++; });
  updateCount();
}

// ---------- Отправка ----------
async function sendMessage() {
  const content = messageInput.value.trim();
  const username = userName || 'Аноним';
  if (!content) return;

  const payload = {
    username,
    content,
    reply_to: replyTo ? `${replyTo.username}: ${replyTo.content}` : null,
  };

  const { error } = await db.from('messages').insert([payload]);

  if (error) {
    console.error('Ошибка отправки:', error);
    alert('Не удалось отправить: ' + error.message);
  } else {
    messageInput.value = '';
    clearReply();
  }
}

// ---------- Realtime ----------
function subscribeToNewMessages() {
  db
    .channel('public:messages')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, (payload) => {
      addMessageToScreen(payload.new);
      totalMessages++;
      updateCount();
    })
    .subscribe();
}

// ---------- Запуск ----------
loadUser().then(() => {
  loadMessages();
  subscribeToNewMessages();
});
sendBtn.addEventListener('click', sendMessage);
messageInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') sendMessage();
});
