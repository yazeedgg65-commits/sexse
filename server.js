require('dotenv').config();
const express = require('express');
const path = require('path');
const cookieSession = require('cookie-session');
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;

const app = express();
const PORT = process.env.PORT || 3000;

app.set('trust proxy', 1);
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

app.use(
  cookieSession({
    name: 'sexse_session',
    keys: [process.env.SESSION_SECRET || 'sexse-legendary-secret-key-2026'],
    maxAge: 7 * 24 * 60 * 60 * 1000,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production'
  })
);

app.use((req, res, next) => {
  if (req.session && !req.session.regenerate) {
    req.session.regenerate = (cb) => cb();
  }
  if (req.session && !req.session.save) {
    req.session.save = (cb) => cb();
  }
  next();
});

app.use(passport.initialize());
app.use(passport.session());

passport.serializeUser((user, done) => done(null, user));
passport.deserializeUser((user, done) => done(null, user));

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  passport.use(
    new GoogleStrategy(
      {
        clientID: process.env.GOOGLE_CLIENT_ID,
        clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        callbackURL:
          process.env.CALLBACK_URL || 'https://sexse.onrender.com/auth/google/callback'
      },
      (accessToken, refreshToken, profile, done) => {
        done(null, {
          id: profile.id,
          name: profile.displayName || 'مستخدم Google',
          email:
            profile.emails && profile.emails[0] ? profile.emails[0].value : '',
          avatar:
            profile.photos && profile.photos[0] ? profile.photos[0].value : ''
        });
      }
    )
  );
} else {
  console.warn('⚠️ تنبيه: GOOGLE_CLIENT_ID أو GOOGLE_CLIENT_SECRET غير مضبوط.');
}

// خريطة افتراضية للعبة المكعبات (10 صفوف × 14 عمود)
const defaultGrid = [
  [0,0,0,0,0,0,0,0,0,0,0,0,0,0],
  [0,0,0,0,0,0,0,0,0,0,0,0,4,0],
  [0,0,0,0,0,0,0,0,0,3,1,1,1,0],
  [0,0,0,0,0,0,3,0,0,0,0,0,0,0],
  [0,0,0,0,0,1,1,1,0,0,0,0,0,0],
  [0,0,3,0,0,0,0,0,0,0,3,0,0,0],
  [0,1,1,1,0,0,0,0,0,1,1,1,0,0],
  [0,0,0,0,0,0,2,0,0,0,0,0,0,0],
  [5,0,0,0,0,1,1,1,0,0,0,2,0,0],
  [1,1,1,1,1,1,1,1,1,1,1,1,1,1]
];

const gamesStore = [
  {
    id: 'snake-classic',
    mode: 'snake',
    title: 'الثعبان الكلاسيكية (Snake)',
    author: 'متجر sexse',
    genre: 'أركيد',
    coverImage: ''
  },
  {
    id: 'blocks-temple',
    mode: 'blocks',
    title: 'قلعة المكعبات والقفز',
    author: 'فريق sexse',
    genre: 'منصات ومكعبات',
    playerColor: '#38bdf8',
    bgColor: '#090d16',
    gravity: 0.55,
    jumpPower: 10.5,
    moveSpeed: 4.5,
    grid: defaultGrid,
    coverImage: ''
  },
  {
    id: 'html-clicker-demo',
    mode: 'html',
    title: 'تحدي النقر السريع (HTML)',
    author: 'فريق sexse',
    genre: 'HTML مخصصة',
    htmlCode: `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="UTF-8">
<style>
  body { margin:0; background:#0f172a; color:#fff; font-family:sans-serif; display:flex; flex-direction:column; align-items:center; justify-content:center; height:100vh; }
  button { background:#38bdf8; color:#061322; border:none; padding:16px 28px; font-size:20px; font-weight:bold; border-radius:14px; cursor:pointer; }
  button:active { transform:scale(0.95); }
</style>
</head>
<body>
  <h2>النقاط: <span id="pts">0</span></h2>
  <button onclick="document.getElementById('pts').textContent = ++window.c">اضغط لجمع النقاط ⚡</button>
  <script>window.c = 0;</script>
</body>
</html>`,
    coverImage: ''
  }
];

function ensureAuthApi(req, res, next) {
  if (req.isAuthenticated && req.isAuthenticated() && req.user) {
    return next();
  }
  return res.status(401).json({
    error: 'لازم تسجل دخول بحساب Google أولاً عشان تصنع وتحفظ لعبة.'
  });
}

app.get(
  '/auth/google',
  passport.authenticate('google', { scope: ['profile', 'email'] })
);

app.get(
  '/auth/google/callback',
  passport.authenticate('google', { failureRedirect: '/?authError=1' }),
  (req, res) => res.redirect('/')
);

app.get('/auth/logout', (req, res) => {
  req.logout(() => {
    req.session = null;
    res.redirect('/');
  });
});

app.get('/api/me', (req, res) => {
  if (req.isAuthenticated && req.isAuthenticated() && req.user) {
    return res.json({ loggedIn: true, user: req.user });
  }
  return res.json({ loggedIn: false, user: null });
});

app.get('/api/games', (req, res) => {
  res.json({ games: gamesStore });
});

app.post('/api/games', ensureAuthApi, (req, res) => {
  const {
    title,
    genre,
    mode,
    playerColor,
    bgColor,
    gravity,
    jumpPower,
    moveSpeed,
    grid,
    htmlCode,
    coverImage
  } = req.body || {};

  if (!title || !String(title).trim()) {
    return res.status(400).json({ error: 'اكتب اسم اللعبة أولاً.' });
  }

  const safeMode = mode === 'html' ? 'html' : 'blocks';
  const safeImage =
    typeof coverImage === 'string' && coverImage.startsWith('data:image/')
      ? coverImage
      : '';

  const newGame = {
    id: 'game-' + Date.now(),
    mode: safeMode,
    title: String(title).trim().slice(0, 50),
    author: req.user.name || 'مستخدم Google',
    authorEmail: req.user.email || '',
    genre: String(genre || (safeMode === 'html' ? 'لعبة HTML' : 'مكعبات')).slice(0, 25),
    playerColor: /^#[0-9A-Fa-f]{6}$/.test(playerColor) ? playerColor : '#38bdf8',
    bgColor: /^#[0-9A-Fa-f]{6}$/.test(bgColor) ? bgColor : '#090d16',
    gravity: Math.min(1.5, Math.max(0.2, Number(gravity) || 0.55)),
    jumpPower: Math.min(18, Math.max(5, Number(jumpPower) || 10.5)),
    moveSpeed: Math.min(10, Math.max(2, Number(moveSpeed) || 4.5)),
    grid: Array.isArray(grid) && grid.length === 10 ? grid : defaultGrid,
    htmlCode: safeMode === 'html' ? String(htmlCode || '').slice(0, 60000) : '',
    coverImage: safeImage
  };

  gamesStore.unshift(newGame);
  return res.status(201).json({ game: newGame });
});

app.use(express.static(path.join(__dirname, 'public')));

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
