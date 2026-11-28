require('dotenv').config();
const express = require('express');
const path = require('path');
const cookieSession = require('cookie-session');
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;

const app = express();
const PORT = process.env.PORT || 3000;

app.set('trust proxy', 1);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.use(
  cookieSession({
    name: 'sexse_session',
    keys: [process.env.SESSION_SECRET || 'sexse-super-secret-key-2026'],
    maxAge: 7 * 24 * 60 * 60 * 1000,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production'
  })
);

// توافق مع cookie-session لـ Passport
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

passport.serializeUser((user, done) => {
  done(null, user);
});

passport.deserializeUser((user, done) => {
  done(null, user);
});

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
        const user = {
          id: profile.id,
          name: profile.displayName || 'مستخدم Google',
          email:
            profile.emails && profile.emails[0] ? profile.emails[0].value : '',
          avatar:
            profile.photos && profile.photos[0] ? profile.photos[0].value : ''
        };
        return done(null, user);
      }
    )
  );
} else {
  console.warn('⚠️ تحذير: GOOGLE_CLIENT_ID أو GOOGLE_CLIENT_SECRET غير مضبوط في متغيرات البيئة.');
}

// تخزين الألعاب في الذاكرة (مع ألعاب جاهزة في المتجر)
const gamesStore = [
  {
    id: 'snake-classic',
    title: 'الثعبان الكلاسيكية (Snake)',
    author: 'متجر sexse',
    genre: 'أركيد',
    speed: 6,
    targetScore: 15,
    playerColor: '#22c55e',
    bgColor: '#0f172a',
    mechanic: 'collect',
    coverImage: ''
  },
  {
    id: 'star-catcher',
    title: 'صائد النجوم السريع',
    author: 'فريق التطوير',
    genre: 'مغامرة',
    speed: 7,
    targetScore: 10,
    playerColor: '#38bdf8',
    bgColor: '#111827',
    mechanic: 'dash',
    coverImage: ''
  }
];

function ensureAuthApi(req, res, next) {
  if (req.isAuthenticated && req.isAuthenticated() && req.user) {
    return next();
  }
  return res.status(401).json({
    error: 'يجب تسجيل الدخول بحساب Google أولاً لصنع وحفظ لعبة.'
  });
}

// مسارات المصادقة عبر Google
app.get(
  '/auth/google',
  passport.authenticate('google', {
    scope: ['profile', 'email']
  })
);

app.get(
  '/auth/google/callback',
  passport.authenticate('google', {
    failureRedirect: '/?authError=1'
  }),
  (req, res) => {
    res.redirect('/');
  }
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

// مسارات الألعاب
app.get('/api/games', (req, res) => {
  res.json({ games: gamesStore });
});

app.post('/api/games', ensureAuthApi, (req, res) => {
  const {
    title,
    genre,
    speed,
    targetScore,
    playerColor,
    bgColor,
    mechanic,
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
    genre: String(genre || 'أكشن ومرح').slice(0, 25),
    speed: Math.min(10, Math.max(2, Number(speed) || 5)),
    targetScore: Math.min(999, Math.max(1, Number(targetScore) || 10)),
    playerColor: /^#[0-9A-Fa-f]{6}$/.test(playerColor) ? playerColor : '#22c55e',
    bgColor: /^#[0-9A-Fa-f]{6}$/.test(bgColor) ? bgColor : '#0f172a',
    mechanic: ['collect', 'dash', 'shield'].includes(mechanic) ? mechanic : 'collect',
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
