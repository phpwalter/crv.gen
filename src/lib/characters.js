// Characters on show pages: which are named people worth listing, and which are walk-on roles
// ("Bartender", "Ship's captain", "Gorilla man") that add nothing for a reader or a search engine.

// Single-word roles (compared lowercased).
const ROLES = new Set([
  'announcer', 'narrator', 'bartender', 'guard', 'gunman', 'prowler', 'cook', 'waiter', 'waitress', 'soldier',
  'stableman', 'housekeeper', 'intruder', 'kidnapper', 'commander', 'cockney', 'ghoul', 'werewolf', 'housebreaker',
  'doctor', 'nurse', 'clerk', 'driver', 'operator', 'woman', 'man', 'girl', 'boy', 'policeman', 'officer', 'sheriff',
  'deputy', 'maid', 'butler', 'servant', 'sailor', 'pilot', 'voice', 'messenger', 'landlady', 'landlord',
  'secretary', 'reporter', 'stranger', 'thug', 'henchman', 'porter', 'conductor', 'detective', 'inspector',
  'sergeant', 'captain', 'lieutenant', 'priest', 'judge', 'jailer', 'warden', 'bellboy', 'clerk', 'cabbie',
  'cabdriver', 'attendant', 'receptionist', 'native', 'villager', 'crowd', 'mob', 'thief', 'killer', 'murderer',
]);

/**
 * True for a named character ("Skip Turner", "Clawfoot", "The Lama of Kang Ho"); false for a role
 * ("Bartender", "Police lieutenant", "Hat-check girl", "Hartley boy", "Gunman").
 * A role is a single role word, or a name whose words after the first are all lowercase.
 */
export function isNamedCharacter(name) {
  const n = String(name || '').trim();
  if (!n) return false;
  const words = n.split(/\s+/);
  if (words.length === 1) return !ROLES.has(n.toLowerCase());
  if (/^the$/i.test(words[0])) return true;                       // "The Master", "The Lama of Kang Ho"
  return words.slice(1).some((w) => /^[A-Z]/.test(w));           // "Bell ringer" no; "Captain Bart Friday" yes
}
