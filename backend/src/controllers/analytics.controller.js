const pool = require('../config/db');

exports.getSummary = async (req, res) => {
  const month = req.query.month || new Date().toISOString().slice(0, 7); // YYYY-MM
  try {
    const totalsRes = await pool.query(
      `SELECT type, COALESCE(SUM(amount), 0) AS total
       FROM transactions
       WHERE user_id = $1 AND TO_CHAR(transaction_date, 'YYYY-MM') = $2
       GROUP BY type`,
      [req.user.id, month]
    );

    let total_income = 0;
    let total_expense = 0;
    for (const row of totalsRes.rows) {
      if (row.type === 'income') total_income = Number(row.total);
      if (row.type === 'expense') total_expense = Number(row.total);
    }

    const balance = total_income - total_expense;
    const savings_rate = total_income > 0 ? Math.round((balance / total_income) * 100) : 0;

    const byCatRes = await pool.query(
      `SELECT c.id AS category_id, COALESCE(c.name, 'Khác') AS name,
              COALESCE(c.color, '#9CA3AF') AS color, COALESCE(c.icon, 'category') AS icon,
              SUM(t.amount) AS total
       FROM transactions t
       LEFT JOIN categories c ON t.category_id = c.id
       WHERE t.user_id = $1 AND t.type = 'expense' AND TO_CHAR(t.transaction_date, 'YYYY-MM') = $2
       GROUP BY c.id, c.name, c.color, c.icon
       ORDER BY total DESC`,
      [req.user.id, month]
    );

    const by_category = byCatRes.rows.map((r) => ({
      ...r,
      total: Number(r.total),
      percent: total_expense > 0 ? Math.round((Number(r.total) / total_expense) * 100) : 0,
    }));

    const topRes = await pool.query(
      `SELECT t.id, t.amount, t.note, t.transaction_date,
              c.name AS category_name, c.color AS category_color, c.icon AS category_icon
       FROM transactions t
       LEFT JOIN categories c ON t.category_id = c.id
       WHERE t.user_id = $1 AND t.type = 'expense' AND TO_CHAR(t.transaction_date, 'YYYY-MM') = $2
       ORDER BY t.amount DESC
       LIMIT 5`,
      [req.user.id, month]
    );

    res.json({
      month,
      total_income,
      total_expense,
      balance,
      savings_rate,
      by_category,
      top_transactions: topRes.rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Lỗi thống kê chi tiêu' });
  }
};

exports.getSpendingMap = async (req, res) => {
  const month = req.query.month || new Date().toISOString().slice(0, 7);
  try {
    const result = await pool.query(
      `SELECT t.id, t.amount, t.note, t.transaction_date, t.latitude, t.longitude, t.location_name,
              c.name AS category_name, c.color AS category_color, c.icon AS category_icon
       FROM transactions t
       LEFT JOIN categories c ON t.category_id = c.id
       WHERE t.user_id = $1 AND t.type = 'expense'
         AND TO_CHAR(t.transaction_date, 'YYYY-MM') = $2
         AND t.latitude IS NOT NULL AND t.longitude IS NOT NULL
       ORDER BY t.transaction_date DESC`,
      [req.user.id, month]
    );
    res.json({ month, count: result.rows.length, locations: result.rows });
  } catch (err) {
    res.status(500).json({ message: 'Lỗi lấy dữ liệu bản đồ chi tiêu' });
  }
};