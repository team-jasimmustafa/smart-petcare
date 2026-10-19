const User = require('../models/User');

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const CHUNK_SIZE = 100;

function isExpoPushToken(token) {
  return typeof token === 'string' && /^ExponentPushToken\[.+\]$/.test(token);
}

function chunk(items, size) {
  const groups = [];
  for (let i = 0; i < items.length; i += size) groups.push(items.slice(i, i + size));
  return groups;
}

/**
 * Sends Expo push messages and drops DeviceNotRegistered tokens from user records.
 * Never throws — notification delivery must not break API responses.
 */
async function sendExpoPush(messages) {
  const valid = (messages || []).filter((message) => isExpoPushToken(message?.to));
  if (!valid.length) return { sent: 0 };

  try {
    for (const batch of chunk(valid, CHUNK_SIZE)) {
      const response = await fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Accept-Encoding': 'gzip, deflate',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(batch),
      });

      if (!response.ok) {
        console.warn('Expo push HTTP error:', response.status, await response.text());
        continue;
      }

      const payload = await response.json();
      const tickets = payload?.data || [];
      const staleTokens = [];

      tickets.forEach((ticket, index) => {
        if (ticket?.status === 'error') {
          console.warn('Expo push ticket error:', ticket.message, ticket.details);
          if (ticket.details?.error === 'DeviceNotRegistered') {
            staleTokens.push(batch[index].to);
          }
        }
      });

      if (staleTokens.length) {
        await User.updateMany(
          { expoPushTokens: { $in: staleTokens } },
          { $pull: { expoPushTokens: { $in: staleTokens } } }
        );
      }
    }
  } catch (error) {
    console.warn('Expo push send failed:', error.message);
  }

  return { sent: valid.length };
}

module.exports = { isExpoPushToken, sendExpoPush };
