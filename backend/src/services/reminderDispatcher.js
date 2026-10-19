const Reminder = require('../models/Reminder');
const Pet = require('../models/Pet');
const { notifyUser } = require('./notify');

const LOOKAHEAD_MS = 15 * 60 * 1000;
const INTERVAL_MS = 60 * 1000;

let timer = null;
let running = false;

/**
 * Finds incomplete reminders due now (or within the next 15 minutes) that have not
 * been push-notified yet, then notifies the pet owner once.
 */
async function dispatchDueReminders() {
  if (running) return;
  running = true;

  try {
    const now = new Date();
    const until = new Date(now.getTime() + LOOKAHEAD_MS);

    const reminders = await Reminder.find({
      completedAt: null,
      notifiedAt: null,
      dueAt: { $lte: until },
    }).limit(100);

    for (const reminder of reminders) {
      const pet = await Pet.findById(reminder.pet).select('owner name');
      if (!pet) {
        reminder.notifiedAt = now;
        await reminder.save();
        continue;
      }

      await notifyUser({
        userId: pet.owner,
        kind: 'reminder',
        title: reminder.title,
        message: `${pet.name || 'Your pet'} · ${reminder.kind} reminder is due`,
        pet: pet._id,
        reminder: reminder._id,
      });

      reminder.notifiedAt = new Date();
      await reminder.save();
    }
  } catch (error) {
    console.warn('Reminder push dispatcher failed:', error.message);
  } finally {
    running = false;
  }
}

function startReminderDispatcher() {
  if (timer) return;
  void dispatchDueReminders();
  timer = setInterval(() => {
    void dispatchDueReminders();
  }, INTERVAL_MS);
  if (typeof timer.unref === 'function') timer.unref();
}

function stopReminderDispatcher() {
  if (!timer) return;
  clearInterval(timer);
  timer = null;
}

module.exports = { dispatchDueReminders, startReminderDispatcher, stopReminderDispatcher };
