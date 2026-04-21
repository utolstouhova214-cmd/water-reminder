const API_URL = 'http://localhost:3000/api';
let reminderInterval = null;
let isPushEnabled = false;

const statusDiv = document.getElementById('status');
const startBtn = document.getElementById('startReminderBtn');
const stopBtn = document.getElementById('stopReminderBtn');
const intervalInput = document.getElementById('interval');
const enablePushBtn = document.getElementById('enablePushBtn');
const pushStatus = document.getElementById('pushStatus');
const logDiv = document.getElementById('log');

function addLog(message) {
    const entry = document.createElement('div');
    entry.className = 'log-entry';
    entry.textContent = new Date().toLocaleTimeString() + ' - ' + message;
    logDiv.appendChild(entry);
    logDiv.scrollTop = logDiv.scrollHeight;
    console.log(message);
}

async function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) {
        statusDiv.textContent = '❌ Service Worker не поддерживается';
        return false;
    }
    try {
        const registration = await navigator.serviceWorker.register('/sw.js');
        addLog('✅ Service Worker зарегистрирован');
        statusDiv.textContent = '✅ Service Worker активен';
        return registration;
    } catch (error) {
        addLog('❌ Ошибка: ' + error.message);
        return false;
    }
}

async function subscribeToPush() {
    if (!('PushManager' in window)) {
        addLog('❌ Push не поддерживаются');
        return false;
    }
    try {
        const keyResponse = await fetch(API_URL + '/public-key');
        const { publicKey } = await keyResponse.json();
        const registration = await navigator.serviceWorker.ready;
        const subscription = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: publicKey
        });
        await fetch(API_URL + '/subscribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(subscription)
        });
        addLog('✅ Подписка на push создана');
        pushStatus.textContent = '🔔 Push-уведомления: ВКЛЮЧЕНЫ';
        return true;
    } catch (error) {
        addLog('❌ Ошибка подписки: ' + error.message);
        return false;
    }
}

function startReminders() {
    if (reminderInterval) clearInterval(reminderInterval);
    const minutes = parseInt(intervalInput.value);
    if (minutes < 1) return;
    const milliseconds = minutes * 60 * 1000;
    const sendReminder = () => {
        addLog('💧 НАПОМИНАНИЕ: пора пить воду!');
        if (isPushEnabled) {
            fetch(API_URL + '/send-notification', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ title: '💧 Water Reminder', body: 'Пора пить воду!' })
            }).catch(e => addLog('Ошибка: ' + e.message));
        } else if (Notification.permission === 'granted') {
            new Notification('💧 Water Reminder', { body: 'Пора пить воду!' });
        }
    };
    reminderInterval = setInterval(sendReminder, milliseconds);
    startBtn.disabled = true;
    stopBtn.disabled = false;
    addLog('✅ Напоминания запущены: каждые ' + minutes + ' минут');
}

function stopReminders() {
    if (reminderInterval) {
        clearInterval(reminderInterval);
        reminderInterval = null;
        startBtn.disabled = false;
        stopBtn.disabled = true;
        addLog('⏹️ Напоминания остановлены');
    }
}

async function init() {
    const swRegistered = await registerServiceWorker();
    if (swRegistered && 'Notification' in window) {
        if (Notification.permission === 'granted') {
            isPushEnabled = await subscribeToPush();
        }
    }
}

startBtn.onclick = startReminders;
stopBtn.onclick = stopReminders;
enablePushBtn.onclick = async () => {
    if (Notification.permission !== 'granted') {
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') return;
    }
    isPushEnabled = await subscribeToPush();
};
init();
