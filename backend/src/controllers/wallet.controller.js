const pool = require('../config/db');

exports.getWallets = async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM wallets WHERE user_id = $1 ORDER BY id ASC',
      [req.user.id]
    );
    const totalBalance = result.rows.reduce((sum, w) => sum + Number(w.balance), 0);
    res.json({ total_balance: totalBalance, wallets: result.rows });
  } catch (err) {
    res.status(500).json({ message: 'Lỗi lấy danh sách ví' });
  }
};

exports.createWallet = async (req, res) => {
  const { name, type = 'cash', balance = 0, currency = 'VND' } = req.body;
  if (!name) return res.status(400).json({ message: 'Tên ví không được để trống' });
  try {
    const result = await pool.query(
      'INSERT INTO wallets (user_id, name, type, balance, currency) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [req.user.id, name, type, balance, currency]
    );
    res.status(201).json({ wallet: result.rows[0] });
  } catch (err) {
    res.status(500).json({ message: 'Lỗi tạo ví mới' });
  }
};

exports.getCategories = async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM categories WHERE user_id IS NULL OR user_id = $1 ORDER BY id ASC',
      [req.user.id]
    );
    res.json({ categories: result.rows });
  } catch (err) {
    res.status(500).json({ message: 'Lỗi lấy danh sách danh mục' });
  }
};

exports.createCategory = async (req, res) => {
  const { name, type, icon = 'category', color = '#4A90E2' } = req.body;
  if (!name || !['income', 'expense'].includes(type)) {
    return res.status(400).json({ message: 'Thiếu tên hoặc loại danh mục (income/expense)' });
  }
  try {
    const result = await pool.query(
      'INSERT INTO categories (user_id, name, type, icon, color) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [req.user.id, name, type, icon, color]
    );
    res.status(201).json({ category: result.rows[0] });
  } catch (err) {
    res.status(500).json({ message: 'Lỗi tạo danh mục mới' });
  }
};