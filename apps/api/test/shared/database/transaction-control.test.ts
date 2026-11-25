import { describe, expect, it } from 'vitest';

import { findTransactionControl } from '../../../src/shared/database/seed-runner.js';

// The runner applies every seed file inside one transaction (ADR-0004). A statement that opens or
// ends a transaction would break that, so the runner looks for one at the start of each statement.
describe('findTransactionControl', () => {
  it.each([
    ['COMMIT', 'INSERT INTO notes (id) VALUES (1);\nCOMMIT;'],
    ['BEGIN', 'BEGIN;\nINSERT INTO notes (id) VALUES (1);'],
    ['ROLLBACK', 'INSERT INTO notes (id) VALUES (1); ROLLBACK;'],
    // Postgres's other spellings of the same statements.
    ['END', 'INSERT INTO notes (id) VALUES (1);\nEND;'],
    ['ABORT', 'ABORT;'],
    ['START TRANSACTION', 'START TRANSACTION;'],
    ['PREPARE TRANSACTION', "PREPARE TRANSACTION 'seed';"],
  ])('finds %s at the start of a statement', (statement, text) => {
    expect(findTransactionControl(text)).toBe(statement);
  });

  it('finds it whatever its case, as Postgres reads keywords', () => {
    expect(findTransactionControl('commit;')).toBe('commit');
  });

  it('finds it after a comment, and as the last statement without a semicolon', () => {
    expect(findTransactionControl('-- the seed\nBEGIN;')).toBe('BEGIN');
    expect(findTransactionControl('/* the seed */ COMMIT')).toBe('COMMIT');
    expect(findTransactionControl('SELECT 1;\n\n  rollback')).toBe('rollback');
  });

  it('finds nothing in a file without one', () => {
    expect(findTransactionControl('')).toBeUndefined();
    expect(
      findTransactionControl(
        'INSERT INTO notes (id) VALUES (1) ON CONFLICT DO NOTHING;\nSELECT 1;',
      ),
    ).toBeUndefined();
  });

  it('ignores the words inside strings, also with an escaped quote', () => {
    expect(
      findTransactionControl("INSERT INTO notes VALUES ('x'); SELECT 'COMMIT';"),
    ).toBeUndefined();
    expect(findTransactionControl("INSERT INTO notes VALUES ('it''s; COMMIT');")).toBeUndefined();
    expect(findTransactionControl("INSERT INTO notes VALUES (E'it\\'s; COMMIT');")).toBeUndefined();
  });

  it('ignores the words inside quoted identifiers', () => {
    expect(findTransactionControl('SELECT 1 AS "a; COMMIT";')).toBeUndefined();
  });

  it('ignores the words inside comments, also nested ones', () => {
    expect(findTransactionControl('-- COMMIT;\nSELECT 1;')).toBeUndefined();
    expect(
      findTransactionControl('/* outer /* inner; COMMIT; */ still a comment; COMMIT */ SELECT 1;'),
    ).toBeUndefined();
  });

  // Postgres refuses such a file anyway; the scan only has to end without taking the comment.
  it('reads an unclosed block comment as a comment to the end of the file', () => {
    expect(findTransactionControl('SELECT 1;\n/* never closed\nCOMMIT;')).toBeUndefined();
  });

  it('ignores the BEGIN and END of a function body in dollar quotes', () => {
    expect(
      findTransactionControl(
        'CREATE FUNCTION touch() RETURNS void LANGUAGE plpgsql AS $$ BEGIN PERFORM 1; END $$;',
      ),
    ).toBeUndefined();
    expect(
      findTransactionControl(
        'DO $body$ BEGIN PERFORM 1; END $body$;\nINSERT INTO notes (id) VALUES (1);',
      ),
    ).toBeUndefined();
  });

  it('ignores END and COMMIT when they do not start a statement', () => {
    expect(findTransactionControl('SELECT CASE WHEN true THEN 1 END AS ending;')).toBeUndefined();
    expect(findTransactionControl('SELECT 1 AS commit_count;')).toBeUndefined();
  });

  it('does not take a longer word for the statement', () => {
    expect(findTransactionControl('ENDING;')).toBeUndefined();
    expect(findTransactionControl('BEGINNER;')).toBeUndefined();
  });
});
