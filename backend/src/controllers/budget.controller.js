const pool = require('../config/db');

exports.getBudgets = async (req, res) => {
  try {
    const query = `
      SELECT b.*, c.name AS category_name, c.icon AS category_icon, c.color AS category_color,
             COALESCE((
               SELECT SUM(t.amount)
               FROM transactions t
               WHERE t.user_id = b.user_id
                 AND t.type = 'expense'
                 AND t.transaction_date::date BETWEEN b.start_date AND b.end_date
                 AND (b.category_id IS NULL OR t.category_id = b.category_id)
             ), 0) AS spent
      FROM budgets b
      LEFT JOIN categories c ON b.category_id = c.id
      WHERE b.user_id = $1
      ORDER BY b.id DESC
    `;
    const result = await pool.query(query, [req.user.id]);

    const budgets = result.rows.map((b) => {
      const limit = Number(b.amount_limit);
      const spent = Number(b.spent);
      const percent = limit > 0 ? Math.round((spent / limit) * 100) : 0;
      const status = percent >= 100 ? 'exceeded' : percent >= 80 ? 'warning' : 'ok';
      return { ...b, spent, percent, status };
    });

    res.json({ budgets });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Lỗi lấy danh sách ngân sách' });
  }
};

exports.createBudget = async (req, res) => {
  const { category_id, name, amount_limit, period = 'monthly', start_date, end_date } = req.body;
  if (!name || !amount_limit || Number(amount_limit) <= 0 || !start_date || !end_date) {
    return res.status(400).json({ message: 'Vui lòng nhập đủ tên, hạn mức, ngày bắt đầu và kết thúc' });
  }
  try {
    const result = await pool.query(
      `INSERT INTO budgets (user_id, category_id, name, amount_limit, period, start_date, end_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [req.user.id, category_id || null, name, amount_limit, period, start_date, end_date]
    );
    res.status(201).json({ budget: result.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Lỗi tạo ngân sách' });
  }
};

exports.deleteBudget = async (req, res) => {
  try {
    const result = await pool.query(
      'DELETE FROM budgets WHERE id = $1 AND user_id = $2 RETURNING id',
      [req.params.id, req.user.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ message: 'Không tìm thấy ngân sách' });
    res.json({ message: 'Đã xóa ngân sách' });
  } catch (err) {
    res.status(500).json({ message: 'Lỗi xóa ngân sách' });
  }
};
