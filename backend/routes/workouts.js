import { Router } from 'express';
import { ObjectId } from 'mongodb';
import { addExerciseNames, parseExercises } from '../utils/exerciseSets.js';
import {
  findLastWorkoutWith,
  suggestWeight,
} from '../utils/weightSuggestion.js';

const router = Router();

function parseWorkout(body) {
  const date = new Date(body.date);
  if (!body.date || isNaN(date)) {
    return { error: 'A valid date is required' };
  }
  const { exercises, error } = parseExercises(body.exercises);
  if (error) {
    return { error };
  }

  const workout = { date, exercises, durationMinutes: null, notes: '' };
  if (body.durationMinutes !== undefined && body.durationMinutes !== '') {
    const duration = Number(body.durationMinutes);
    if (!Number.isFinite(duration) || duration < 0) {
      return { error: 'Duration must be a positive number' };
    }
    workout.durationMinutes = duration;
  }
  if (typeof body.notes === 'string') workout.notes = body.notes.trim();

  return { workout };
}

// READ (workouts)
router.get('/', async (req, res) => {
  try {
    const workouts = await req.app.locals.db
      .collection('workouts')
      .find({ userId: req.user._id })
      .sort({ date: -1 })
      .toArray();
    res.json(workouts);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// READ (progress for one exercise)
router.get('/progress/:exerciseId', async (req, res) => {
  try {
    if (!ObjectId.isValid(req.params.exerciseId)) {
      return res.status(400).json({ error: 'Invalid exercise id' });
    }
    const exerciseId = new ObjectId(req.params.exerciseId);

    const sessions = await req.app.locals.db
      .collection('workouts')
      .aggregate([
        {
          $match: { userId: req.user._id, 'exercises.exerciseId': exerciseId },
        },
        { $unwind: '$exercises' },
        { $match: { 'exercises.exerciseId': exerciseId } },
        { $unwind: '$exercises.sets' },
        {
          $group: {
            _id: '$_id',
            date: { $first: '$date' },
            exerciseName: { $first: '$exercises.exerciseName' },
            topWeight: { $max: '$exercises.sets.weight' },
            totalReps: { $sum: '$exercises.sets.reps' },
            volume: {
              $sum: {
                $multiply: ['$exercises.sets.weight', '$exercises.sets.reps'],
              },
            },
          },
        },
        { $sort: { date: 1 } },
        {
          $project: {
            _id: 0,
            workoutId: '$_id',
            date: 1,
            exerciseName: 1,
            topWeight: 1,
            totalReps: 1,
            volume: 1,
          },
        },
      ])
      .toArray();

    let personalRecord = null;
    for (const session of sessions) {
      if (!personalRecord || session.topWeight > personalRecord.weight) {
        personalRecord = { weight: session.topWeight, date: session.date };
      }
    }

    res.json({
      exerciseId,
      exerciseName: sessions[0]?.exerciseName ?? null,
      sessions,
      personalRecord,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// READ (weight suggestion for one exercise)
router.get('/suggestion/:exerciseId', async (req, res) => {
  try {
    if (!ObjectId.isValid(req.params.exerciseId)) {
      return res.status(400).json({ error: 'Invalid exercise id' });
    }
    const exerciseId = new ObjectId(req.params.exerciseId);

    const lastWorkout = await findLastWorkoutWith(
      req.app.locals.db,
      req.user._id,
      exerciseId
    );
    if (!lastWorkout) {
      return res.json({
        exerciseId,
        suggestedWeight: null,
        reason: 'Log this exercise once to get a suggestion',
      });
    }

    const suggestion = suggestWeight(lastWorkout, exerciseId);
    res.json({
      exerciseId,
      exerciseName: suggestion.exerciseName,
      lastWorkoutDate: suggestion.lastWorkoutDate,
      daysSince: suggestion.daysSince,
      lastWeight: suggestion.lastWeight,
      suggestedWeight: suggestion.suggestedWeight,
      reason: suggestion.reason,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// READ (one workout)
router.get('/:id', async (req, res) => {
  try {
    if (!ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid workout id' });
    }
    const workout = await req.app.locals.db
      .collection('workouts')
      .findOne({ _id: new ObjectId(req.params.id), userId: req.user._id });
    if (!workout) {
      return res.status(404).json({ error: 'Workout not found' });
    }
    res.json(workout);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// CREATE (workout)
router.post('/', async (req, res) => {
  try {
    const { workout, error } = parseWorkout(req.body);
    if (error) {
      return res.status(400).json({ error });
    }

    const db = req.app.locals.db;
    if (!(await addExerciseNames(db, workout.exercises))) {
      return res.status(404).json({ error: 'Exercise not found' });
    }

    workout.userId = req.user._id;
    workout.createdAt = new Date();
    workout.lastModified = new Date();

    const result = await db.collection('workouts').insertOne(workout);
    res.status(201).json({ _id: result.insertedId, ...workout });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// UPDATE (workout)
router.put('/:id', async (req, res) => {
  try {
    if (!ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid workout id' });
    }
    const { workout, error } = parseWorkout(req.body);
    if (error) {
      return res.status(400).json({ error });
    }

    const db = req.app.locals.db;
    if (!(await addExerciseNames(db, workout.exercises))) {
      return res.status(404).json({ error: 'Exercise not found' });
    }

    const result = await db
      .collection('workouts')
      .updateOne(
        { _id: new ObjectId(req.params.id), userId: req.user._id },
        { $set: { ...workout, lastModified: new Date() } }
      );
    if (result.matchedCount === 0) {
      return res.status(404).json({ error: 'Workout not found' });
    }
    res.json({ updated: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE (workout)
router.delete('/:id', async (req, res) => {
  try {
    if (!ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ error: 'Invalid workout id' });
    }
    const result = await req.app.locals.db
      .collection('workouts')
      .deleteOne({ _id: new ObjectId(req.params.id), userId: req.user._id });
    if (result.deletedCount === 0) {
      return res.status(404).json({ error: 'Workout not found' });
    }
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
