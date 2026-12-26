'use strict';
const { randomBytes } = require('node:crypto');
const adventure = require('./adventure.js');
const energy = require('./expedition-energy.js');

const unitPrice = 8,
  maxHearts = 2;
function preview(ws) {
  const { hp, maxHp, mobWounds = 0, progress } = ws.profile;
  const balance = progress.coins;
  const atCamp = adventure.inCamp(ws.state);
  const hearts = Math.min(
    maxHearts,
    mobWounds,
    maxHp - hp,
    Math.max(1, Math.floor(balance / unitPrice)),
  );
  const price = hearts * unitPrice;
  let reason = '';
  if (!ws.guestKey) reason = 'Leczenie wymaga zapisanej postaci.';
  else if (hp === maxHp) reason = 'Masz już pełne zdrowie.';
  else if (!hearts || hp < 1) reason = 'Brak ran od potworów do wyleczenia.';
  else if (!atCamp) reason = 'Wróć do obozu, żeby wypić miksturę.';
  else if (balance < price) reason = 'Za mało monet na tę miksturę.';
  return { hp, maxHp, balance, atCamp, hearts, price, unitPrice, maxHearts, reason };
}
function offer(ws) {
  const quote = preview(ws);
  // A single outstanding offer per connection. Never save or broadcast its identifier.
  ws.healingOffer = quote.reason ? null : { ...quote, id: randomBytes(16).toString('hex') };
  return ws.healingOffer || quote;
}
function confirm(ws, message, now = Date.now()) {
  const quote = ws.healingOffer;
  ws.healingOffer = null;
  const live = preview(ws);
  if (live.reason) return live.reason;
  if (
    !quote ||
    quote.id !== message.id ||
    ['balance', 'price', 'hp', 'hearts'].some(
      (key) => quote[key] !== live[key] || message[key] !== live[key],
    )
  )
    return 'Oferta się zmieniła. Sprawdź saldo i zdrowie.';
  energy.debit(ws.profile.progress, live.price, now);
  ws.profile.hp += live.hearts;
  ws.profile.mobWounds -= live.hearts;
  return null;
}
module.exports = { offer, confirm };
