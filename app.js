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
window.toggleNotifications = async function() {
    if (!myProfile) return void alert('Профиль не загружен.');
    const t = document.getElementById('check-notify');
    try {
        const e = await navigator.serviceWorker.ready;
        let n = await e.pushManager.getSubscription();
        if (n) return await n.unsubscribe(), await db.from('push_subscriptions').delete().eq('user_short_id', myProfile.id), t && t.classList.remove('active'), void alert('Уведомления выключены.');
        const o = await Notification.requestPermission();
        if ('granted' !== o) return void alert('Разрешение не получено.');
        n = await e.pushManager.subscribe({
            userVisibleOnly: !0,
            applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
        }), await db.from('push_subscriptions').insert([{
            user_short_id: myProfile.id,
            subscription: n
        }]), t && t.classList.add('active'), alert('Уведомления включены!')
    } catch (t) {
        alert('Ошибка: ' + t.message)
    }
};

function urlBase64ToUint8Array(t) {
    const e = '='.repeat((4 - t.length % 4) % 4);
    const n = (t + e).replace(/-/g, '+').replace(/_/g, '/');
    const o = atob(n);
    return Uint8Array.from([...o].map(t => t.charCodeAt(0)))
}
async function checkNotificationStatus() {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
    try {
        const t = await navigator.serviceWorker.ready;
        if (await t.pushManager.getSubscription()) document.getElementById('check-notify')?.classList.add('active')
    } catch (t) {}
}
window.applyTheme = function(t, e) {
    const n = document.documentElement;
    document.body.classList.remove('dark-theme'), document.querySelectorAll('.snowflake').forEach(t => t.remove());
    const o = (t, e) => {
        const n = document.getElementById(t);
        n && n.classList.toggle('active', e)
    };
    if ('winter' === t) {
        n.style.setProperty('--accent', '#a0d8ef'), n.style.setProperty('--accent-light', '#e0f2fe'), o('check-winter', !0), startSnow(30)
    } else if ('day' === t) {
        const t = ['#f7b731', '#eb3b5a', '#4b7bec', '#20bf6b', '#fd79a8', '#a29bfe'][new Date().getDate() % 6];
        n.style.setProperty('--accent', t), n.style.setProperty('--accent-light', t + '33'), o('check-day', !0)
    } else if ('personal' === t) {
        const t = e || '#007bff';
        n.style.setProperty('--accent', t), n.style.setProperty('--accent-light', t + '33'), o('check-personal', !0)
    } else 'dark' === t && (document.body.classList.add('dark-theme'), o('check-dark', !0));
    localStorage.setItem('airnet_theme', t), e && localStorage.setItem('airnet_custom_color', e)
};
window.startSnow = function(t) {
    for (let e = 0; e < t; e++) {
        const n = document.createElement('div');
        n.classList.add('snowflake'), n.innerText = '❄', n.style.left = e * (100 / t) + 'vw', n.style.animationDuration = 5 * Math.random() + 5 + 's', n.style.animationDelay = 10 * Math.random() + 's', n.style.fontSize = 6 * Math.random() + 8 + 'px', document.body.appendChild(n)
    }
};
window.setTheme = function(t) {
    applyTheme(t, localStorage.getItem('airnet_custom_color')), 'personal' === t && openColorPicker()
}, window.openColorPicker = function() {
    document.getElementById('color-picker-modal')?.classList.add('show');
    const t = document.getElementById('custom-color');
    t && (t.value = localStorage.getItem('airnet_custom_color') || '#007bff')
}, window.closeColorPicker = function() {
    document.getElementById('color-picker-modal')?.classList.remove('show')
};
async function initProfile() {
    if (!myProfile) {
        const t = Math.floor(1e3 + 9e3 * Math.random()).toString();
        myProfile = {
            id: t,
            name: 'Аноним'
        }, localStorage.setItem('airnet_profile_v1', JSON.stringify(myProfile))
    }
    document.getElementById('profile-id').innerText = myProfile.id, document.getElementById('profile-display-name').innerText = myProfile.name, document.getElementById('profile-name-input').value = myProfile.name;
    const t = document.querySelector('.theme-section');
    if (t && !document.getElementById('notify-item')) {
        const e = document.createElement('div');
        e.id = 'notify-item', e.className = 'theme-item', e.onclick = window.toggleNotifications, e.innerHTML = '<span>Уведомления</span><div class="theme-checkbox" id="check-notify"></div>', t.appendChild(e), checkNotificationStatus()
    }
    await db.from('profiles').upsert({
        short_id: myProfile.id,
        username: myProfile.name,
        last_seen: (new Date).toISOString()
    }, {
        onConflict: 'short_id'
    }), setInterval(updateLastSeen, 3e4)
}
async function updateLastSeen() {
    if (myProfile) try {
        await db.from('profiles').update({
            last_seen: (new Date).toISOString()
        }).eq('short_id', myProfile.id)
    } catch (t) {}
}
document.getElementById('save-name-btn')?.addEventListener('click', async () => {
    const t = document.getElementById('profile-name-input').value.trim();
    t && (myProfile.name = t, localStorage.setItem('airnet_profile_v1', JSON.stringify(myProfile)), document.getElementById('profile-display-name').innerText = t, await db.from('profiles').update({
        username: t
    }).eq('short_id', myProfile.id), alert('Имя сохранено!'), currentChatId && loadMessages())
});
window.switchTab = function(t) {
    const e = document.getElementById('screen-chat-room'),
        n = document.getElementById('screen-chats'),
        o = document.getElementById('screen-profile');
    e.classList.contains('active') && e.classList.remove('active'), 'chats' === t ? (o.classList.remove('active'), n.classList.add('active')) : (n.classList.remove('active'), o.classList.add('active')), document.querySelectorAll('.nav-btn').forEach(t => t.classList.remove('active')), document.getElementById('chats' === t ? 'nav-chats' : 'nav-profile')?.classList.add('active')
};
window.openGlobalChat = async function() {
    currentChatId = 'global', document.getElementById('chat-title-name').innerText = 'Общий чат', document.getElementById('chat-status').innerText = '', document.getElementById('screen-chats').classList.remove('active'), document.getElementById('screen-chat-room').classList.add('active'), await markChatAsRead('global'), await loadMessages()
};
window.openPersonalChat = async function(t, e, n) {
    currentChatId = t, document.getElementById('chat-title-name').innerText = e, document.getElementById('screen-chats').classList.remove('active'), document.getElementById('screen-chat-room').classList.add('active'), await markChatAsRead(t), await loadMessages(), updateChatStatus(n), clearInterval(statusInterval), statusInterval = setInterval(() => updateChatStatus(n), 3e4)
};
async function updateChatStatus(t) {
    if (t) {
        const {
            data: e
        } = await db.from('profiles').select('last_seen').eq('short_id', t).single();
        if (e && e.last_seen) {
            const t = Math.floor((new Date - new Date(e.last_seen)) / 6e4);
            document.getElementById('chat-status').innerText = t < 1 ? 'в сети' : t < 60 ? `был(а) ${t} мин. назад` : 'был(а) давно'
        }
    }
}
async function loadChatList() {
    const t = document.getElementById('chat-list-container');
    if (!t) return;
    t.innerHTML = '<div class="chat-item" id="global-chat-item" onclick="openGlobalChat()"><div class="chat-avatar">💬</div><div class="chat-info"><div class="chat-name">Общий чат</div><div class="chat-preview">Кликни, чтобы открыть</div></div><div class="unread-badge" id="badge-global" style="display: none;">!</div></div>';
    try {
        const {
            data: e
        } = await db.from('chats').select('*').or(`user1_id.eq.${myProfile.id},user2_id.eq.${myProfile.id}`);
        if (e) {
            const n = [];
            for (let o of e) {
                const e = o.user1_id === myProfile.id ? o.user2_id : o.user1_id;
                if (n.includes(e)) continue;
                n.push(e);
                const {
                    data: n
                } = await db.from('profiles').select('username').eq('short_id', e).single(), r = n ? n.username : e, a = document.createElement('div');
                a.className = 'chat-item swipeable', a.dataset.chatId = o.id, a.innerHTML = `<div class="swipe-delete-bg">Удалить</div><div class="chat-content" onclick="openPersonalChat(${o.id}, '${r}', '${e}')"><div class="chat-avatar">👤</div><div class="chat-info"><div class="chat-name">${r}</div><div class="chat-preview">ID: ${e}</div></div><div class="unread-badge" id="badge-${o.id}" style="display: none;">!</div></div>`, setupSwipeToDelete(a, o.id, t), t.appendChild(a), checkUnread(o.id)
            }
        }
        checkUnread('global')
    } catch (t) {
        console.error('loadChatList:', t)
    }
}
async function checkUnread(t) {
    let e = db.from('messages').select('id').order('id', {
        ascending: !1
    }).limit(1);
    e = 'global' === t ? e.is('chat_id', null) : e.eq('chat_id', t);
    const {
        data: n
    } = await e;
    if (n && n.length > 0) {
        const e = n[0].id;
        e > parseInt(localStorage.getItem(`last_read_id_${t}`) || 0) && (document.getElementById(`badge-${t}`).style.display = 'flex')
    }
}
async function markChatAsRead(t) {
    let e = db.from('messages').select('id').order('id', {
        ascending: !1
    }).limit(1);
    e = 'global' === t ? e.is('chat_id', null) : e.eq('chat_id', t);
    const {
        data: n
    } = await e;
    n && n.length > 0 && localStorage.setItem(`last_read_id_${t}`, n[0].id);
    const o = document.getElementById(`badge-${t}`);
    o && (o.style.display = 'none')
}

function setupSwipeToDelete(t, e, n) {
    let o = 0,
        r = 0,
        a = !1,
        s = !1;
    const i = t.querySelector('.chat-content');
    i && (t.addEventListener('touchstart', t => {
        t.touches[0].clientX < .7 * window.innerWidth || (o = t.touches[0].clientX, r = o, a = !0, s = !1, i.style.transition = 'none')
    }, {
        passive: !0
    }), t.addEventListener('touchmove', t => {
        if (!a) return;
        r = t.touches[0].clientX;
        const e = r - o;
        Math.abs(e) > 5 && (s = !0), e < 0 && (i.style.transform = `translateX(${Math.max(e,-window.innerWidth)}px)`)
    }, {
        passive: !0
    }), t.addEventListener('touchend', () => {
        if (!a) return;
        a = !1, i.style.transition = 'transform 0.2s ease';
        const n = r - o;
        return s ? void(n < -.5 * window.innerWidth ? (i.style.transform = 'translateX(-100%)', setTimeout(async () => {
            t.classList.add('removing'), setTimeout(async () => {
                await db.from('chats').delete().eq('id', e), t.remove()
            }, 300)
        }, 200)) : i.style.transform = 'translateX(0)') : void(i.style.transform = 'translateX(0)')
    }))
}
const modal = document.getElementById('new-chat-modal');
document.getElementById('new-chat-btn')?.addEventListener('click', () => {
    modal && modal.classList.add('show')
}), window.closeModal = function() {
    modal && modal.classList.remove('show');
    const t = document.getElementById('search-id-input');
    t && (t.value = '')
};
window.createNewChat = async function() {
    const t = document.getElementById('search-id-input');
    if (!t) return;
    const e = t.value.trim();
    if (e === myProfile.id) return void alert('Это ваш ID.');
    t.disabled = !0;
    try {
        const {
            data: n,
            error: o
        } = await db.from('profiles').select('*').eq('short_id', e).single();
        if (o || !n) return t.disabled = !1, void alert('Профиль не найден.');
        const {
            data: o
        } = await db.from('chats').select('*').or(`and(user1_id.eq.${myProfile.id},user2_id.eq.${e}),and(user1_id.eq.${e},user2_id.eq.${myProfile.id})`).maybeSingle();
        if (o) return t.disabled = !1, alert('Чат уже существует.'), void closeModal();
        const {
            data: r,
            error: a
        } = await db.from('chats').insert([{
            user1_id: myProfile.id,
            user2_id: e
        }]).select().single();
        if (a) return t.disabled = !1, void alert('Ошибка: ' + a.message);
        await db.from('messages').insert([{
            username: 'Система',
            content: `Создан чат с ${n.username}`,
            chat_id: r.id,
            sender_id: 'system'
        }]), alert(`Чат с ${n.username} создан.`), closeModal(), loadChatList()
    } catch (t) {
        alert('Ошибка: ' + t.message)
    }
    t.disabled = !1
};
const messagesDiv = document.getElementById('messages'),
    messageInput = document.getElementById('message-input'),
    sendBtn = document.getElementById('send-btn'),
    chatTitleCount = document.getElementById('chat-title-count');

function getPlural(t, e) {
    let n = Math.abs(t) % 100,
        o = n % 10;
    return n > 10 && n < 20 ? e[2] : o > 1 && o < 5 ? e[1] : 1 === o ? e[0] : e[2]
}

function updateTitle() {
    chatTitleCount && (chatTitleCount.innerText = `${messageCount} ${getPlural(messageCount,['сообщение','сообщения','сообщений'])}`)
}
async function loadMessages() {
    if (!messagesDiv) return;
    messagesDiv.innerHTML = '', lastMessageId = 0;
    try {
        let t = db.from('messages').select('*').order('created_at', {
            ascending: !0
        });
        t = 'global' === currentChatId ? t.is('chat_id', null) : t.eq('chat_id', currentChatId);
        const {
            data: e
        } = await t;
        if (e) {
            const {
                data: t
            } = await db.from('profiles').select('short_id, username'), n = {};
            t && t.forEach(t => n[t.short_id] = t.username), messageCount = e.filter(t => 'Система' !== t.username).length, updateTitle(), e.forEach(t => {
                t.sender_id && n[t.sender_id] && (t.username = n[t.sender_id]), addMessageToScreen(t), t.id > lastMessageId && (lastMessageId = t.id)
            })
        }
    } catch (t) {
        console.error('loadMessages:', t)
    }
}

function addMessageToScreen(t, e = !1) {
    if (!messagesDiv) return;
    if (document.querySelector(`[data-msg-id="${t.id}"]`)) return;
    const n = document.createElement('div');
    n.dataset.msgId = t.id, 'Система' === t.username ? (n.classList.add('message', 'system'), n.innerText = t.content) : (n.classList.add('message'), t.sender_id === myProfile.id && n.classList.add('own'), n.addEventListener('touchstart', handleTouchStart, {
            passive: !0
        }), n.addEventListener('touchmove', handleTouchMove, {
            passive: !0
        }), n.addEventListener('touchend', handleTouchEnd, {
            passive: !0
        });
        let o = '';
        if (t.created_at) {
            const e = new Date(t.created_at),
                n = String(e.getHours()).padStart(2, '0'),
                r = String(e.getMinutes()).padStart(2, '0');
            o = `<span class="time">${n}:${r}</span>`
        }
        let r = t.reply_text ? `<div class="reply-quote">${t.reply_text}</div>` : ''; n.innerHTML = `<div class="sender">${t.username}</div>${r}<div>${t.content}</div>${o}`, e && t.sender_id !== myProfile.id && (messageCount++, updateTitle(), document.hidden && (document.title = '(1) Новое сообщение | AirNet'))), messagesDiv.appendChild(n), messagesDiv.scrollTop = messagesDiv.scrollHeight
}
async function sendMessage() {
    if (!messageInput || !myProfile) return;
    const t = messageInput.value.trim();
    if (t) {
        let e = {
            username: myProfile.name,
            content: t,
            chat_id: 'global' === currentChatId ? null : currentChatId,
            sender_id: myProfile.id
        };
        replyTo && (e.reply_text = `${replyTo.username}: ${replyTo.content.substring(0,20)}...`, cancelReply()), sendBtn && (sendBtn.disabled = !0);
        try {
            const {
                error: t,
                data: n
            } = await db.from('messages').insert([e]).select().single();
            t || !n ? alert('Ошибка отправки: ' + (t ? t.message : 'Неизвестно')) : (messageInput.value = '', messageCount++, updateTitle(), addMessageToScreen(n), n.id > lastMessageId && (lastMessageId = n.id))
        } catch (t) {
            console.error('sendMessage:', t)
        }
        sendBtn && (sendBtn.disabled = !1)
    }
}

function subscribeToNewMessages() {
    try {
        db.channel('public:messages').on('postgres_changes', {
            event: '*',
            schema: 'public',
            table: 'messages'
        }, t => {
            'INSERT' === t.eventType && (() => {
                const e = t.new,
                    n = e.chat_id || 'global';
                n == currentChatId && document.getElementById('screen-chat-room').classList.contains('active') ? (addMessageToScreen(e, !0), e.id > lastMessageId && (lastMessageId = e.id), markChatAsRead(n)) : e.sender_id !== myProfile.id && (document.getElementById(`badge-${n}`).style.display = 'flex')
            })(), document.getElementById('screen-chat-room').classList.contains('active') || loadChatList()
        }).subscribe(), db.channel('public:chats').on('postgres_changes', {
            event: '*',
            schema: 'public',
            table: 'chats'
        }, t => loadChatList()).subscribe()
    } catch (t) {
        console.error('subscribeToNewMessages:', t)
    }
}

function startPolling() {
    setInterval(async () => {
        if (document.getElementById('screen-chat-room').classList.contains('active')) {
            let t = db.from('messages').select('*').gt('id', lastMessageId).order('created_at', {
                ascending: !0
            });
            t = 'global' === currentChatId ? t.is('chat_id', null) : t.eq('chat_id', currentChatId);
            const {
                data: e
            } = await t;
            e && e.forEach(t => {
                addMessageToScreen(t, !0), t.id > lastMessageId && (lastMessageId = t.id)
            })
        }
    }, 3e3)
}
let touchStartX = 0,
    currentSwipeElement = null;

function handleTouchStart(t) {
    touchStartX = t.changedTouches[0].screenX, currentSwipeElement = t.target.closest('.message'), currentSwipeElement && (currentSwipeElement.style.transition = 'none')
}

function handleTouchMove(t) {
    if (!currentSwipeElement) return;
    const e = t.changedTouches[0].screenX - touchStartX;
    e < 0 && e > -80 && (currentSwipeElement.style.transform = `translateX(${e}px)`)
}

function handleTouchEnd(t) {
    if (!currentSwipeElement) return;
    const e = t.changedTouches[0].screenX - touchStartX;
    currentSwipeElement.style.transition = 'transform 0.2s ease', currentSwipeElement.style.transform = 'translateX(0)', e < -50 && setReply({
        username: currentSwipeElement.querySelector('.sender').innerText,
        content: currentSwipeElement.innerText.replace(currentSwipeElement.querySelector('.sender').innerText, '').trim()
    }), currentSwipeElement = null
}

function setReply(t) {
    replyTo = t, document.getElementById('reply-box').style.display = 'flex', document.getElementById('reply-name').innerText = t.username, document.getElementById('reply-text').innerText = t.content, document.getElementById('message-input').focus()
}
window.cancelReply = function() {
    replyTo = null, document.getElementById('reply-box').style.display = 'none'
}, document.addEventListener('visibilitychange', () => {
    document.hidden || (document.title = 'AirNet')
});
window.onload = () => {
    'serviceWorker' in navigator && navigator.serviceWorker.register('/sw.js').catch(t => console.log(t)), document.getElementById('message-input')?.addEventListener('keypress', t => {
        'Enter' === t.key && document.getElementById('send-btn').click()
    }), document.getElementById('send-btn')?.addEventListener('click', sendMessage), initProfile().then(() => {
        loadChatList(), document.getElementById('screen-chats').classList.add('active'), document.getElementById('bottom-nav').style.display = 'flex', subscribeToNewMessages(), startPolling()
    })
};
