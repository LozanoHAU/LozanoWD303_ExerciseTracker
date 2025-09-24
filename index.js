require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static('public'));

const port = process.env.PORT || 3000;
const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/freecodecamp';

mongoose.connect(mongoUri, {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true }
});

const exerciseSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  description: { type: String, required: true },
  duration: { type: Number, required: true },
  date: { type: Date, default: Date.now }
});

const User = mongoose.model('User', userSchema);
const Exercise = mongoose.model('Exercise', exerciseSchema);

app.get('/', (req, res) => {
  res.sendFile(__dirname + '/views/index.html');
});

app.post('/api/users', async (req, res) => {
  try {
    const username = req.body.username;
    if (!username) return res.status(400).json({ error: 'username required' });

    let existing = await User.findOne({ username }).exec();
    if (existing) return res.json({ username: existing.username, _id: existing._id.toString() });

    const user = new User({ username });
    const saved = await user.save();
    res.json({ username: saved.username, _id: saved._id.toString() });
  } catch (err) {
    res.status(500).json({ error: 'server error' });
  }
});

app.get('/api/users', async (req, res) => {
  try {
    const users = await User.find({}, 'username _id').exec();
    const out = users.map(u => ({ username: u.username, _id: u._id.toString() }));
    res.json(out);
  } catch (err) {
    res.status(500).json({ error: 'server error' });
  }
});

app.post('/api/users/:_id/exercises', async (req, res) => {
  try {
    const userId = req.params._id;
    let { description, duration, date } = req.body;

    if (!description || !duration) {
      return res.status(400).json({ error: 'description and duration required' });
    }

    if (date === '') date = undefined;

    const dur = Number(duration);
    if (isNaN(dur)) return res.status(400).json({ error: 'duration must be a number' });

    const user = await User.findById(userId).exec();
    if (!user) return res.status(400).json({ error: 'unknown userId' });

    let dateObj;
    if (!date) dateObj = new Date();
    else dateObj = new Date(date);

    if (isNaN(dateObj.getTime())) return res.status(400).json({ error: 'Invalid Date' });

    const exercise = new Exercise({
      userId: user._id,
      description: String(description),
      duration: dur,
      date: dateObj
    });

    const saved = await exercise.save();

    res.json({
      username: user.username,
      description: saved.description,
      duration: saved.duration,
      date: saved.date.toDateString(),
      _id: user._id.toString()
    });
  } catch (err) {
    res.status(500).json({ error: 'server error' });
  }
});

app.get('/api/users/:_id/logs', async (req, res) => {
  try {
    const userId = req.params._id;
    let { from, to, limit } = req.query;

    const user = await User.findById(userId).exec();
    if (!user) return res.status(400).json({ error: 'unknown userId' });

    const filter = { userId: user._id };

    if (from) {
      const fromD = new Date(from);
      if (isNaN(fromD.getTime())) return res.status(400).json({ error: 'Invalid from date' });
      filter.date = filter.date || {};
      filter.date.$gte = fromD;
    }
    if (to) {
      const toD = new Date(to);
      if (isNaN(toD.getTime())) return res.status(400).json({ error: 'Invalid to date' });
      filter.date = filter.date || {};
      filter.date.$lte = toD;
    }

    let query = Exercise.find(filter).select('description duration date').sort({ date: 'asc' });

    if (limit) {
      const lim = Number(limit);
      if (!isNaN(lim) && lim > 0) query = query.limit(lim);
    }

    const exercises = await query.exec();

    const log = exercises.map(ex => ({
      description: ex.description,
      duration: ex.duration,
      date: ex.date.toDateString()
    }));

    res.json({
      username: user.username,
      count: log.length,
      _id: user._id.toString(),
      log
    });
  } catch (err) {
    res.status(500).json({ error: 'server error' });
  }
});

app.listen(port, () => {
  console.log(`Your app is listening on port ${port}`);
});
