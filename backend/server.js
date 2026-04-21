const express = require('express');
const cors = require('cors');
const webpush = require('web-push');
const fs = require('fs');

const app = express();
app.use(cors());
app.use(express.json());

const VAPID_FILE = './vapid-keys.json';

if (!fs.existsSync(VAPID_FILE)) {
  console.log('Генерируем VAPID ключи...');
  const keys = webpush.generateVAPIDKeys();
  fs.writeFileSync(VAPID_FILE, JSON.stringify(keys, null, 2));
}

const vapidKeys = JSON.parse(fs.readFileSync(VAPID_FILE));
webpush.setVapidDetails(
  'mailto:your-email@example.com',
  vapidKeys.publicKey,
  vapidKeys.privateKey
);

console.log('Публичный ключ:', vapidKeys.publicKey);

const DB_FILE = './db.json';
if (!fs.existsSync(DB_FILE)) {
  fs.writeFileSync(DB_FILE, JSON.stringify({ subscriptions: [] }));
}

function saveSubscription(subscription) {
  const db = JSON.parse(fs.readFileSync(DB_FILE));
  const exists = db.subscriptions.some(s => s.endpoint === subscription.endpoint);
  if (!exists) {
    db.subscriptions.push(subscription);
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
  }
}

app.get('/api/public-key', (req, res) => {
  res.json({ publicKey: vapidKeys.publicKey });
});

app.post('/api/subscribe', (req, res) => {
  saveSubscription(req.body);
  res.json({ message: 'Подписка сохранена' });
});

app.post('/api/send-notification', (req, res) => {
  const { title, body } = req.body;
  const db = JSON.parse(fs.readFileSync(DB_FILE));
  
  const payload = JSON.stringify({ title, body });
  
  db.subscriptions.forEach(sub => {
    webpush.sendNotification(sub, payload).catch(err => {
      console.error('Ошибка:', err.message);
    });
  });
  
  res.json({ message: 'Отправлено' });
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`Сервер запущен: http://localhost:${PORT}`);
});
