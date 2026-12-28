const CATEGORIES = {
  expense: ['Food', 'Rent', 'Transport', 'Shopping', 'Bills', 'Health', 'Education', 'Entertainment'],
  income: ['Salary', 'Freelance', 'Gifts', 'Interest'],
};

/** Gives a new user something to work with, so they can record money straight away. */
export async function createDefaults(client, userId) {
  await client.query(
    `INSERT INTO wallets (user_id, name, type, currency)
     SELECT id, w.name, w.type, currency FROM users, (VALUES ('Bank account', 'bank'), ('Cash', 'cash')) AS w (name, type)
     WHERE id = $1`,
    [userId]
  );
  for (const [kind, names] of Object.entries(CATEGORIES)) {
    await client.query(
      'INSERT INTO categories (user_id, kind, name) SELECT $1, $2, unnest($3::text[])',
      [userId, kind, names]
    );
  }
}
