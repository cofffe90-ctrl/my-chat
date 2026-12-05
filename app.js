// ВСТАВЬ СЮДА СВОИ ДАННЫЕ ИЗ SUPABASE
const SUPABASE_URL = 'https://dqhdhodpbylhdxsaycbu.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_1tDzjfbvBbIcgvmyWG7hQA_9ApoTLei';

// ВАЖНО: клиент называется db, а не supabase
const db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const messagesDiv = document.getElementById('messages');
const messageInput = document.getElementById('message-input');
const sendBtn = document.getElementById('send-btn');
const usernameInput = document.getElementById('username');

// 1. Загружаем историю сообщений при открытии
async function loadMessages() {
  const { data, error } = await db
    .from('messages')
    .select('*')
    .order('created_at', { ascending: true });

  if (error) {
    console.error('Ошибка загрузки:', error);
    return;
  }
  data.forEach(addMessageToScreen);
}

// 2. Функция для добавления сообщения на экран
function addMessageToScreen(msg) {
  const msgElement = document.createElement('div');
  msgElement.classList.add('message');

  if (msg.username === usernameInput.value) {
    msgElement.classList.add('own');
  }

  const sender = document.createElement('div');
  sender.className = 'sender';
  sender.textContent = msg.username;

  const text = document.createElement('div');
  text.textContent = msg.content;

  msgElement.appendChild(sender);
  msgElement.appendChild(text);
  messagesDiv.appendChild(msgElement);
  messagesDiv.scrollTop = messagesDiv.scrollHeight;
}

// 3. Отправка сообщения
async function sendMessage() {
  const content = messageInput.value.trim();
  const username = usernameInput.value.trim() || 'Аноним';
  if (!content) return;

  const { error } = await db
    .from('messages')
    .insert([{ username: username, content: content }]);

  if (error) {
    console.error('Ошибка отправки:', error);
    alert('Не удалось отправить: ' + error.message);
  } else {
    messageInput.value = '';
  }
}

// 4. Подписка на новые сообщения в реальном времени
function subscribeToNewMessages() {
  db
    .channel('public:messages')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, payload => {
      addMessageToScreen(payload.new);
    })
    .subscribe();
}

// Запуск
loadMessages();
subscribeToNewMessages();
sendBtn.addEventListener('click', sendMessage);
messageInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') sendMessage();
});
