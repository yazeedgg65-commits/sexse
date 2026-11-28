require('dotenv').config();
const express = require('express');
const path = require('path');
const cookieSession = require('cookie-session');
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;

const app = express();
const PORT = process.env.PORT || 3000;

app.set('trust proxy', 1);
app.use(express.json({ limit: '12mb' }));
app.use(express.urlencoded({ extended: true, limit: '12mb' }));

app.use(
  cookieSession({
    name: 'sexse_session',
    keys: [process.env.SESSION_SECRET || 'sexse-super-secret-key-2026'],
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

const gamesStore = [
  {
    id: 'snake-classic',
    title: 'الثعبان الكلاسيكية (Snake)',
    author: 'متجر sexse',
    genre: 'أركيد',
    speed: 6,
    targetScore: 15,
    timeLimit: 60,
    obstaclesCount: 2,
    gravityMode: false,
    doublePoints: false,
    playerColor: '#22c55e',
    bgColor: '#0b1324',
    coverImage: ''
  },
  {
    id: 'neon-dash',
    title: 'تحدي النجوم والعقبات',
    author: 'فريق sexse',
    genre: 'أكشن',
    speed: 7,
    targetScore: 12,
    timeLimit: 45,
    obstaclesCount: 4,
    gravityMode: true,
    doublePoints: true,
    playerColor: '#38bdf8',
    bgColor: '#090d16',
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
    speed,
    targetScore,
    timeLimit,
    obstaclesCount,
    gravityMode,
    doublePoints,
    playerColor,
    bgColor,
    coverImage
  } = req.body || {};

  if (!title || !String(title).trim()) {
    return res.status(400).json({ error: 'اكتب اسم اللعبة أولاً.' });
  }

  const safeImage =
    typeof coverImage === 'string' && coverImage.startsWith('data:image/')
      ? coverImage
      : '';

  const newGame = {
    id: 'game-' + Date.now(),
    title: String(title).trim().slice(0, 50),
    author: req.user.name || 'مستخدم Google',
    authorEmail: req.user.email || '',
    genre: String(genre || 'أكشن').slice(0, 25),
    speed: Math.min(10, Math.max(2, Number(speed) || 6)),
    targetScore: Math.min(500, Math.max(1, Number(targetScore) || 10)),
    timeLimit: Math.min(180, Math.max(15, Number(timeLimit) || 45)),
    obstaclesCount: Math.min(10, Math.max(0, Number(obstaclesCount) || 3)),
    gravityMode: Boolean(gravityMode),
    doublePoints: Boolean(doublePoints),
    playerColor: /^#[0-9A-Fa-f]{6}$/.test(playerColor) ? playerColor : '#22c55e',
    bgColor: /^#[0-9A-Fa-f]{6}$/.test(bgColor) ? bgColor : '#0b1324',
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
