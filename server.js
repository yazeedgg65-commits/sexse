const express = require('express');
const fs = require('fs');
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, 'games.json');

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, 'public')));

// تهيئة ملف البيانات باللعبة الأساسية (الثعبان) إذا لم يكن موجوداً
function initGames() {
  if (!fs.existsSync(DATA_FILE)) {
    const defaultGames = [
      {
        id: 'snake-classic',
        title: 'لعبة الثعبان الكلاسيكية',
        description: 'اجمع التفاح وكبّر الثعبان دون أن تصطدم بالجدران أو بنفسك! تحكم بالأسهم أو اللمس.',
        image: 'https://images.unsplash.com/photo-1614294148960-9aa74063db28?auto=format&fit=crop&w=600&q=80',
        author: 'إدارة المتجر',
        type: 'builtin-snake',
        createdAt: new Date().toISOString()
      }
    ];
    fs.writeFileSync(DATA_FILE, JSON.stringify(defaultGames, null, 2), 'utf8');
  }
}

initGames();

// جلب جميع الألعاب
app.get('/api/games', (req, res) => {
  try {
    const data = fs.readFileSync(DATA_FILE, 'utf8');
    res.json(JSON.parse(data));
  } catch (err) {
    res.status(500).json({ error: 'فشل في جلب الألعاب' });
  }
});

// نشر لعبة جديدة من المحرك
app.post('/api/games', (req, res) => {
  try {
    const { title, description, image, projectData } = req.body;

    if (!title || !description || !image || !projectData) {
      return res.status(400).json({ error: 'يرجى تعبئة الاسم والوصف والصورة وبيانات اللعبة' });
    }

    const games = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    const newGame = {
      id: 'game-' + Date.now(),
      title: title.trim(),
      description: description.trim(),
      image: image.trim(),
      author: 'مطور مجتمع المتجر',
      type: 'custom-blocks',
      projectData,
      createdAt: new Date().toISOString()
    };

    games.unshift(newGame); // إضافة اللعبة في بداية المتجر
    fs.writeFileSync(DATA_FILE, JSON.stringify(games, null, 2), 'utf8');

    res.status(201).json({ message: 'تم نشر اللعبة بنجاح!', game: newGame });
  } catch (err) {
    res.status(500).json({ error: 'حدث خطأ أثناء نشر اللعبة' });
  }
});

// توجيه أي رابط للصفحة الرئيسية
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
