const pool = require('../config/db');

exports.getTransactions = async (req, res) => {
  const { month, wallet_id, category_id, type, search } = req.query;
  const conditions = ['t.user_id = $1'];
  const params = [req.user.id];

  if (month) {
    params.push(month); // định dạng YYYY-MM, VD: 2026-12
    conditions.push(`TO_CHAR(t.transaction_date, 'YYYY-MM') = $${params.length}`);
  }
  if (wallet_id) {
    params.push(wallet_id);
    conditions.push(`t.wallet_id = $${params.length}`);
  }
  if (category_id) {
    params.push(category_id);
    conditions.push(`t.category_id = $${params.length}`);
  }
  if (type) {
    params.push(type);
    conditions.push(`t.type = $${params.length}`);
  }
  if (search) {
    params.push(`%${search}%`);
    conditions.push(`(t.note ILIKE $${params.length} OR c.name ILIKE $${params.length})`);
  }

  try {
    const query = `
      SELECT t.*, c.name AS category_name, c.icon AS category_icon, c.color AS category_color, w.name AS wallet_name
      FROM transactions t
      LEFT JOIN categories c ON t.category_id = c.id
      JOIN wallets w ON t.wallet_id = w.id
      WHERE ${conditions.join(' AND ')}
      ORDER BY t.transaction_date DESC, t.id DESC
    `;
    const result = await pool.query(query, params);
    res.json({ count: result.rows.length, transactions: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Lỗi lấy danh sách giao dịch' });
  }
};

exports.createTransaction = async (req, res) => {
  const {
    wallet_id, category_id, type, amount, note,
    transaction_date, source = 'manual', latitude, longitude, location_name,
  } = req.body;

  if (!wallet_id || !['income', 'expense'].includes(type) || !amount || Number(amount) <= 0) {
    return res.status(400).json({ message: 'Dữ liệu giao dịch không hợp lệ' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Kiểm tra ví thuộc quyền sở hữu của user
    const walletCheck = await client.query(
      'SELECT id FROM wallets WHERE id = $1 AND user_id = $2',
      [wallet_id, req.user.id]
    );
    if (walletCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Không tìm thấy ví' });
    }

    const txRes = await client.query(
      `INSERT INTO transactions
       (user_id, wallet_id, category_id, type, amount, note, transaction_date, source, latitude, longitude, location_name)
       VALUES ($1,$2,$3,$4,$5,$6, COALESCE($7, CURRENT_TIMESTAMP), $8,$9,$10,$11)
       RETURNING *`,
      [req.user.id, wallet_id, category_id || null, type, amount, note || '', transaction_date || null, source, latitude || null, longitude || null, location_name || null]
    );

    // Tự động cộng/trừ số dư ví trong cùng Transaction
    const delta = type === 'income' ? Number(amount) : -Number(amount);
    const walletRes = await client.query(
      'UPDATE wallets SET balance = balance + $1 WHERE id = $2 RETURNING id, name, balance',
      [delta, wallet_id]
    );

    await client.query('COMMIT');
    res.status(201).json({ transaction: txRes.rows[0], wallet: walletRes.rows[0] });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({ message: 'Lỗi khi thêm giao dịch' });
  } finally {
    client.release();
  }
};

exports.deleteTransaction = async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const delRes = await client.query(
      'DELETE FROM transactions WHERE id = $1 AND user_id = $2 RETURNING *',
      [req.params.id, req.user.id]
    );
    if (delRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Không tìm thấy giao dịch' });
    }

    const tx = delRes.rows[0];
    const reverseDelta = tx.type === 'income' ? -Number(tx.amount) : Number(tx.amount);
    await client.query('UPDATE wallets SET balance = balance + $1 WHERE id = $2', [reverseDelta, tx.wallet_id]);

    await client.query('COMMIT');
    res.json({ message: 'Đã xóa giao dịch và hoàn lại số dư ví' });
  } catch (err) {
    await client.query('ROLLBACK');
    res.status(500).json({ message: 'Lỗi khi xóa giao dịch' });
  } finally {
    client.release();
  }
};