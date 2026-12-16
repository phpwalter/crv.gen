import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isNamedCharacter } from '../src/lib/characters.js';

test('named characters are kept', () => {
  for (const n of ['Captain Bart Friday', 'Skip Turner', 'Clawfoot', 'Belshazzar', 'Dr. Julian English', 'The Lama of Kang Ho',
    'The Master', 'Mad King of Angkor', "O'Houlihan", 'Mrs. Roberto Santos', 'Lammy Fink', 'English']) {
    assert.equal(isNamedCharacter(n), true, n);
  }
});

test('walk-on roles are left out', () => {
  for (const n of ['Bartender', 'Guard', 'Gunman', 'Prowler', 'Cook', 'Waiter', 'Werewolf', 'Ghoul', 'Bell ringer',
    'Police lieutenant', "Ship's captain", 'Yacht captain', 'Hat-check girl', 'Hartley boy', 'Gorilla man', 'Deformed man',
    'Beast-faced priest', 'French commander', 'Nameless one', '', null]) {
    assert.equal(isNamedCharacter(n), false, String(n));
  }
});
