const SUPABASE_URL = 'https://dqhdhodpbylhdxsaycbu.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_1tDzjfbvBbIcgvmyWG7hQA_9ApoTLei';
const db = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const VAPID_PUBLIC_KEY = 'BFa4wE4jUUQh-pa9JgMeNJOTxo_hLyOVB_imam-803PdGBlDm9S6VFL_sQ4yCs7E7avKYXpOLI-HgsP2FSqO1zI';

let myProfile = JSON.parse(localStorage.getItem('airnet_profile_v1'));
let currentChatId = 'global';
let lastMessageId = 0;
let statusInterval = null;
let replyTo = null;
let messageCount = 0;

// ================= УВЕДОМЛЕНИЯ =================
window.toggleNotifications = async function() {
  if (!myProfile) { alert('Профиль не загружен.'); return; }
  const checkBox = document.getElementById('check-notify');
  try {
    const registration = await navigator.serviceWorker.ready;
    let subscription = await registration.pushManager.getSubscription();
    if (subscription) {
      await subscription.unsubscribe();
      await db.from('push_subscriptions').delete().eq('user_short_id', myProfile.id);
      if (checkBox) checkBox.classList.remove('active');
      alert('Уведомления выключены.'); return;
    }
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') { alert('Разрешение не получено.'); return; }
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
    });
    await db.from('push_subscriptions').insert([{ user_short_id: myProfile.id, subscription: subscription }]);
    if (checkBox) checkBox.classList.add('active');
    alert('Уведомления включены!');
  } catch (e) { alert('Ошибка: ' + e.message); }
};

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  return Uint8Array.from([...rawData].map(char => char.charCodeAt(0)));
}

async function checkNotificationStatus() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) document.getElementById('check-notify')?.classList.add('active');
  } catch (e) {}
}

// ================= ТЕМЫ =================
window.applyTheme = function(theme, customColor) {
  const root = document.documentElement;
  document.body.classList.remove('dark-theme');
  document.querySelectorAll('.snowflake').forEach(el => el.remove());
  const setActive = (id, active) => { const el = document.getElementById(id); if (el) el.classList.toggle('active', active); };
  if (theme === 'winter') {
    root.style.setProperty('--accent', '#a0d8ef'); root.style.setProperty('--accent-light', '#e0f2fe');
    setActive('check-winter', true); startSnow(30);
  } else if (theme === 'day') {
    const dayColors = ['#f7b731', '#eb3b5a', '#4b7bec', '#20bf6b', '#fd79a8', '#a29bfe'];
    const color = dayColors[new Date().getDate() % dayColors.length];
    root.style.setProperty('--accent', color); root.style.setProperty('--accent-light', color + '33');
    setActive('check-day', true);
  } else if (theme === 'personal') {
    const color = customColor || '#007bff';
    root.style.setProperty('--accent', color); root.style.setProperty('--accent-light', color + '33');
    setActive('check-personal', true);
  } else if (theme === 'dark') {
    document.body.classList.add('dark-theme'); setActive('check-dark', true);
  }
  localStorage.setItem('airnet_theme', theme);
  if (customColor) localStorage.setItem('airnet_custom_color', customColor);
};

window.startSnow = function(count) {
  for (let i = 0; i < count; i++) {
    const snowflake = document.createElement('div');
    snowflake.classList.add('snowflake'); snowflake.innerText = '❄';
    snowflake.style.left = (i * (100 / count)) + 'vw';
    snowflake.style.animationDuration = (Math.random() * 5 + 5) + 's';
    snowflake.style.animationDelay = (Math.random() * 10) + 's';
    snowflake.style.fontSize = (Math.random() * 6 + 8) + 'px';
    document.body.appendChild(snowflake);
  }
};

window.setTheme = function(theme) { applyTheme(theme, localStorage.getItem('airnet_custom_color')); if (theme === 'personal') openColorPicker(); };
window.openColorPicker = function() { document.getElementById('color-picker-modal')?.classList.add('show'); const i = document.getElementById('custom-color'); if(i) i.value = localStorage.getItem('airnet_custom_color') || '#007bff'; };
window.closeColorPicker = function() { document.getElementById('color-picker-modal')?.classList.remove('show'); };

// ================= ПРОФИЛЬ =================
async function initProfile() {
  if (!myProfile) {
    const randomId = Math.floor(1000 + Math.random() * 9000).toString();
    myProfile = { id: randomId, name: 'Аноним' };
    localStorage.setItem('airnet_profile_v1', JSON.stringify(myProfile));
  }
  document.getElementById('profile-id').innerText = myProfile.id;
  document.getElementById('profile-display-name').innerText = myProfile.name;
  document.getElementById('profile-name-input').value = myProfile.name;
  const themeSection = document.querySelector('.theme-section');
  if (themeSection && !document.getElementById('notify-item')) {
    const notifyItem = document.createElement('div');
    notifyItem.id = 'notify-item'; notifyItem.className = 'theme-item'; notifyItem.onclick = window.toggleNotifications;
    notifyItem.innerHTML = `<span>Уведомления</span><div class="theme-checkbox" id="check-notify"></div>`;
    themeSection.appendChild(notifyItem); checkNotificationStatus();
  }
  await db.from('profiles').upsert({ short_id: myProfile.id, username: myProfile.name, last_seen: new Date().toISOString() }, { onConflict: 'short_id' });
  setInterval(updateLastSeen, 30000);
}

async function updateLastSeen() {
  if (!myProfile) return;
  try { await db.from('profiles').update({ last_seen: new Date().toISOString() }).eq('short_id', myProfile.id); } catch (e) {}
}

document.getElementById('save-name-btn')?.addEventListener('click', async () => {
  const newName = document.getElementById('profile-name-input').value.trim();
  if (!newName) return;
  myProfile.name = newName;
  localStorage.setItem('airnet_profile_v1', JSON.stringify(myProfile));
  document.getElementById('profile-display-name').innerText = newName;
  await db.from('profiles').update({ username: newName }).eq('short_id', myProfile.id);
  alert('Имя сохранено!'); if (currentChatId) loadMessages();
});

// ================= НАВИГАЦИЯ =================
window.switchTab = function(tab) {
  const chatRoom = document.getElementById('screen-chat-room');
  const chatsScreen = document.getElementById('screen-chats');
  const profileScreen = document.getElementById('screen-profile');
  if (chatRoom.classList.contains('active')) chatRoom.classList.remove('active');
  if (tab === 'chats') { profileScreen.classList.remove('active'); chatsScreen.classList.add('active'); }
  else { chatsScreen.classList.remove('active'); profileScreen.classList.add('active'); }
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById(tab === 'chats' ? 'nav-chats' : 'nav-profile')?.classList.add('active');
};

window.openGlobalChat = async function() {
  currentChatId = 'global';
  document.getElementById('chat-title-name').innerText = 'Общий чат';
  document.getElementById('chat-status').innerText = '';
  document.getElementById('screen-chats').classList.remove('active');
  document.getElementById('screen-chat-room').classList.add('active');
  await markChatAsRead('global'); await loadMessages();
};

window.openPersonalChat = async function(chatId, partnerName, partnerId) {
  currentChatId = chatId;
  document.getElementById('chat-title-name').innerText = partnerName;
  document.getElementById('screen-chats').classList.remove('active');
  document.getElementById('screen-chat-room').classList.add('active');
  await markChatAsRead(chatId); await loadMessages();
  updateChatStatus(partnerId); clearInterval(statusInterval);
  statusInterval = setInterval(() => updateChatStatus(partnerId), 30000);
};

async function updateChatStatus(partnerId) {
  if (!partnerId) return;
  const { data } = await db.from('profiles').select('last_seen').eq('short_id', partnerId).single();
  if (data && data.last_seen) {
    const diffMin = Math.floor((new Date() - new Date(data.last_seen)) / 60000);
    document.getElementById('chat-status').innerText = diffMin < 1 ? 'в сети' : diffMin < 60 ? `был(а) ${diffMin} мин. назад` : 'был(а) давно';
  }
}
