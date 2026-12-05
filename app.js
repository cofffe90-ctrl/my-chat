// ВСТАВЬ СЮДА СВОИ ДАННЫЕ ИЗ SUPABASE
const SUPABASE_URL = 'https://dqhdhodpbylhdxsaycbu.supabase.co';
const SUPABASE_ANON_KEY = 'СЮДА_ВСТАВЬ_КЛЮЧ_КОТОРЫЙ_НАЧИНАЕТСЯ_С_sb_publishable_';

const supabase = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const messagesDiv = document.getElementById('messages');
const messageInput = document.getElementById('message-input');
const sendBtn = document.getElementById('send-btn');
const usernameInput = document.getElementById('username');

// 1. Загружаем историю сообщений при открытии
async function loadMessages() {
  const { data, error } = await supabase
    .from('messages')
    .select('*')
    .order('created_at', { ascending: true });
  
  if (error) console.error('Ошибка загрузки:', error);
  else data.forEach(addMessageToScreen);
}

// 2. Функция для добавления сообщения на экран
function addMessageToScreen(msg) {
  const msgElement = document.createElement('div');
  msgElement.classList.add('message');
  
  if (msg.username === usernameInput.value) {
    msgElement.classList.add('own');
  }
  
  msgElement.innerHTML = `<div class="sender">${msg.username}</div><div>${msg.content}</div>`;
  messagesDiv.appendChild(msgElement);
  messagesDiv.scrollTop = messagesDiv.scrollHeight;
}

// 3. Отправка сообщения
async function sendMessage() {
  const content = messageInput.value.trim();
  const username = usernameInput.value.trim() || 'Аноним';
  if (!content) return;

  const { error } = await supabase
    .from('messages')
    .insert([{ username: username, content: content }]);

  if (error) console.error('Ошибка отправки:', error);
  else messageInput.value = '';
}

// 4. Подписываемся на новые сообщения в реальном времени
function subscribeToNewMessages() {
  supabase
    .channel('public:messages')
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, payload => {
      addMessageToScreen(payload.new);
    })
    .subscribe();
}

// Запускаем всё при загрузке страницы
loadMessages();
subscribeToNewMessages();
sendBtn.addEventListener('click', sendMessage);
messageInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') sendMessage();
});
