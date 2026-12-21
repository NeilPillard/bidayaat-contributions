// Never interrupt an existing session when admission changes.
export function startAllowed(actor, action, env = process.env) {
  if (!['start-market','start-game'].includes(action)) return true;
  if (env.BIDAYAAT_PAUSE_STARTS === '1') return false;
  const list = env.BIDAYAAT_PILOT_TEACHERS?.trim();
  return !list || list.split(',').map(id => id.trim()).includes(actor.id);
}
