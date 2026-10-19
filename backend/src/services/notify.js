const NotificationEvent = require('../models/NotificationEvent');
const NotificationPreferences = require('../models/NotificationPreferences');
const User = require('../models/User');
const { sendExpoPush } = require('./pushService');

const KIND_PREF = {
  health: 'healthAlerts',
  reminder: 'reminders',
  consultation: 'chatMessages',
  payment: 'push',
};

/**
 * Creates an in-app notification and, when allowed by preferences, delivers an Expo push.
 * `userId` is the recipient (owner, vet, or admin) — stored on NotificationEvent.owner.
 */
async function notifyUser({
  userId,
  kind,
  title,
  message,
  pet,
  reminder,
  consultation,
  payment,
  data = {},
  createEvent = true,
}) {
  if (!userId || !kind || !title || !message) return null;

  let event = null;
  if (createEvent) {
    event = await NotificationEvent.create({
      owner: userId,
      kind,
      title,
      message,
      pet,
      reminder,
      consultation,
      payment,
    });
  }

  try {
    const prefs =
      (await NotificationPreferences.findOne({ user: userId })) ||
      (await NotificationPreferences.create({ user: userId }));

    if (!prefs.push) return event;

    const categoryKey = KIND_PREF[kind];
    if (categoryKey && categoryKey !== 'push' && prefs[categoryKey] === false) {
      return event;
    }

    const user = await User.findById(userId).select('expoPushTokens');
    const tokens = user?.expoPushTokens || [];
    if (!tokens.length) return event;

    const pushData = {
      kind,
      ...(event ? { notificationId: event.id } : {}),
      ...(pet ? { petId: String(pet) } : {}),
      ...(reminder ? { reminderId: String(reminder) } : {}),
      ...(consultation ? { consultationId: String(consultation) } : {}),
      ...(payment ? { paymentId: String(payment) } : {}),
      ...Object.fromEntries(
        Object.entries(data).map(([key, value]) => [key, value == null ? '' : String(value)])
      ),
    };

    await sendExpoPush(
      tokens.map((to) => ({
        to,
        sound: 'default',
        title,
        body: message,
        data: pushData,
      }))
    );
  } catch (error) {
    console.warn('notifyUser push skipped:', error.message);
  }

  return event;
}

module.exports = { notifyUser };
