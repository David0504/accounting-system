const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const swaggerUi = require('swagger-ui-express');
const YAML = require('yamljs');

const app = express();
const PORT = 8081;
const JWT_SECRET = 'accounting-system-secret-key-2026';

// 中间件
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// 数据库连接（腾讯云 MySQL）
const dbConfig = {
  host: '10.0.0.14',
  port: 3306,
  user: 'root',
  password: 'dwc19940409-19930915',
  database: 'accounting_system',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
};

let db;

// 初始化数据库连接
async function initDb() {
  try {
    db = await mysql.createConnection(dbConfig);
    console.log('✅ 数据库连接成功');
    
    // 检查表是否存在
    const [tables] = await db.execute("SHOW TABLES LIKE 'users'");
    if (tables.length === 0) {
      console.log('⚠️ 用户表不存在，正在创建...');
      await db.execute(`
        CREATE TABLE users (
          id INT AUTO_INCREMENT PRIMARY KEY,
          username VARCHAR(50) UNIQUE NOT NULL,
          password VARCHAR(255) NOT NULL,
          email VARCHAR(100),
          role ENUM('admin', 'user') DEFAULT 'user',
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        )
      `);
      
      // 创建测试账号
      const hashedPassword = await bcrypt.hash('accounting123', 10);
      await db.execute(
        'INSERT INTO users (username, password, email, role) VALUES (?, ?, ?, ?)',
        ['admin', hashedPassword, 'admin@example.com', 'admin']
      );
      await db.execute(
        'INSERT INTO users (username, password, email, role) VALUES (?, ?, ?, ?)',
        ['user1', hashedPassword, 'user1@example.com', 'user']
      );
      await db.execute(
        'INSERT INTO users (username, password, email, role) VALUES (?, ?, ?, ?)',
        ['user2', hashedPassword, 'user2@example.com', 'user']
      );
      
      console.log('✅ 测试账号创建完成');
    }
    
    console.log('✅ 数据库初始化完成');
  } catch (error) {
    console.error('❌ 数据库连接失败:', error.message);
    process.exit(1);
  }
}

// 认证中间件
function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  
  if (!token) {
    return res.status(401).json({ success: false, message: '未授权访问' });
  }
  
  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ success: false, message: '令牌无效' });
    }
    req.user = user;
    next();
  });
}

// 路由

// 健康检查
app.get('/api/health', (req, res) => {
  res.json({
    status: 'UP',
    service: 'Accounting System Express',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    database: db ? 'connected' : 'disconnected'
  });
});

// 用户登录
app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    
    // 查找用户
    const [users] = await db.execute(
      'SELECT * FROM users WHERE username = ?',
      [username]
    );
    
    if (users.length === 0) {
      return res.status(401).json({
        success: false,
        message: '用户名或密码错误'
      });
    }
    
    const user = users[0];
    
    // 验证密码
    const validPassword = await bcrypt.compare(password, user.password);
    if (!validPassword) {
      return res.status(401).json({
        success: false,
        message: '用户名或密码错误'
      });
    }
    
    // 生成 JWT
    const token = jwt.sign(
      {
        id: user.id,
        username: user.username,
        role: user.role,
        email: user.email
      },
      JWT_SECRET,
      { expiresIn: '24h' }
    );
    
    res.json({
      success: true,
      message: '登录成功',
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        role: user.role
      }
    });
  } catch (error) {
    console.error('登录错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

// 获取用户列表（需要认证）
app.get('/api/users', authenticateToken, async (req, res) => {
  try {
    const [users] = await db.execute(
      'SELECT id, username, email, role, created_at FROM users ORDER BY id'
    );
    
    res.json({
      success: true,
      data: users
    });
  } catch (error) {
    console.error('获取用户列表错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

// 获取当前用户的分类列表
app.get('/api/categories', authenticateToken, async (req, res) => {
  try {
    const [categories] = await db.execute(
      'SELECT * FROM categories WHERE user_id IN (1, ?) ORDER BY type, sort_order',
      [req.user.id]
    );
    
    res.json({
      success: true,
      data: categories
    });
  } catch (error) {
    console.error('获取分类错误:', error);
    res.status(500).json({ success: false, message: '服务器内部错误' });
  }
});

// 获取记账记录（支持搜索和筛选，管理员可查看所有）
app.get('/api/records', authenticateToken, async (req, res) => {
  try {
    const { keyword, category, type, startDate, endDate, limit = 50, offset = 0, userId } = req.query;
    
    // 管理员可以查看所有用户的记录，普通用户只能看自己的
    const isAdmin = req.user.role === 'admin';
    
    let sql = `SELECT r.*, c.name as category_name, c.icon as category_icon, c.color as category_color, u.username as user_name
               FROM records r 
               LEFT JOIN categories c ON r.category_id = c.id
               LEFT JOIN users u ON r.user_id = u.id
               WHERE 1=1`;
    const params = [];
    
    // 用户权限筛选
    if (!isAdmin) {
      sql += ' AND r.user_id = ?';
      params.push(req.user.id);
    } else if (userId) {
      sql += ' AND r.user_id = ?';
      params.push(userId);
    }
    
    if (keyword) {
      sql += ' AND r.description LIKE ?';
      params.push(`%${keyword}%`);
    }
    if (category) {
      sql += ' AND c.name = ?';
      params.push(category);
    }
    if (type) {
      sql += ' AND r.type = ?';
      params.push(type);
    }
    if (startDate) {
      sql += ' AND r.record_date >= ?';
      params.push(startDate);
    }
    if (endDate) {
      sql += ' AND r.record_date <= ?';
      params.push(endDate);
    }
    
    sql += ` ORDER BY r.record_date DESC, r.id DESC LIMIT ${parseInt(limit)} OFFSET ${parseInt(offset)}`;
    
    const [records] = await db.execute(sql, params);
    
    // 获取总数
    let countSql = `SELECT COUNT(*) as total FROM records r WHERE r.user_id = ?`;
    const countParams = [req.user.id];
    if (keyword) {
      countSql += ' AND r.description LIKE ?';
      countParams.push(`%${keyword}%`);
    }
    if (type) {
      countSql += ' AND r.type = ?';
      countParams.push(type);
    }
    const [countResult] = await db.execute(countSql, countParams);
    
    res.json({
      success: true,
      data: records,
      total: countResult[0].total
    });
  } catch (error) {
    console.error('获取记录错误:', error);
    res.status(500).json({ success: false, message: '服务器内部错误' });
  }
});

// 获取统计信息（管理员可查看所有）
app.get('/api/stats', authenticateToken, async (req, res) => {
  try {
    const { startDate, endDate, userId } = req.query;
    
    // 管理员可以查看所有用户的统计，普通用户只能看自己的
    const isAdmin = req.user.role === 'admin';
    
    let sql = `SELECT 
               SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) as total_income,
               SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as total_expense,
               COUNT(*) as count
               FROM records WHERE 1=1`;
    const params = [];
    
    // 用户权限筛选
    if (!isAdmin) {
      sql += ' AND user_id = ?';
      params.push(req.user.id);
    } else if (userId) {
      sql += ' AND user_id = ?';
      params.push(userId);
    }
    
    if (startDate) {
      sql += ' AND record_date >= ?';
      params.push(startDate);
    }
    if (endDate) {
      sql += ' AND record_date <= ?';
      params.push(endDate);
    }
    
    const [result] = await db.execute(sql, params);
    
    res.json({
      success: true,
      data: {
        income: parseFloat(result[0].total_income) || 0,
        expense: parseFloat(result[0].total_expense) || 0,
        balance: (parseFloat(result[0].total_income) || 0) - (parseFloat(result[0].total_expense) || 0),
        count: result[0].count || 0
      }
    });
  } catch (error) {
    console.error('获取统计错误:', error);
    res.status(500).json({ success: false, message: '服务器内部错误' });
  }
});

// 创建记账记录
app.post('/api/records', authenticateToken, async (req, res) => {
  try {
    const { amount, type, description, category, record_date, payment_method, tags } = req.body;
    
    // 获取分类ID
    let categoryId = null;
    if (category) {
      const [cats] = await db.execute(
        'SELECT id FROM categories WHERE user_id IN (1, ?) AND name = ? AND type = ?',
        [req.user.id, category, type]
      );
      if (cats.length > 0) {
        categoryId = cats[0].id;
      }
    }
    
    const [result] = await db.execute(
      `INSERT INTO records (user_id, category_id, amount, type, description, record_date, payment_method, tags) 
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [req.user.id, categoryId, amount, type, description, record_date || new Date().toISOString().split('T')[0], payment_method || 'other', tags || '']
    );
    
    res.json({
      success: true,
      message: '记录创建成功',
      id: result.insertId
    });
  } catch (error) {
    console.error('创建记录错误:', error);
    res.status(500).json({ success: false, message: '服务器内部错误' });
  }
});

// 更新记录
app.put('/api/records/:id', authenticateToken, async (req, res) => {
  try {
    const { amount, type, description, category, record_date } = req.body;
    
    // 获取分类ID
    let categoryId = null;
    if (category) {
      const [cats] = await db.execute(
        'SELECT id FROM categories WHERE user_id IN (1, ?) AND name = ? AND type = ?',
        [req.user.id, category, type]
      );
      if (cats.length > 0) categoryId = cats[0].id;
    }
    
    await db.execute(
      'UPDATE records SET category_id = ?, amount = ?, type = ?, description = ?, record_date = ? WHERE id = ? AND user_id = ?',
      [categoryId, amount, type, description, record_date, req.params.id, req.user.id]
    );
    
    res.json({ success: true, message: '记录更新成功' });
  } catch (error) {
    console.error('更新记录错误:', error);
    res.status(500).json({ success: false, message: '服务器内部错误' });
  }
});

// 删除记录
app.delete('/api/records/:id', authenticateToken, async (req, res) => {
  try {
    await db.execute(
      'DELETE FROM records WHERE id = ? AND user_id = ?',
      [req.params.id, req.user.id]
    );
    
    res.json({
      success: true,
      message: '记录删除成功'
    });
  } catch (error) {
    console.error('删除记录错误:', error);
    res.status(500).json({ success: false, message: '服务器内部错误' });
  }
});

// 创建分类
app.post('/api/categories', authenticateToken, async (req, res) => {
  try {
    const { name, type, color, icon } = req.body;
    if (!name || !type) {
      return res.status(400).json({ success: false, message: '分类名称和类型必填' });
    }
    
    const [result] = await db.execute(
      'INSERT INTO categories (user_id, name, type, icon, color, sort_order, is_default) VALUES (?, ?, ?, ?, ?, 0, 0)',
      [req.user.id, name, type, icon || (type === 'expense' ? 'shopping' : 'money'), color || '#667eea']
    );
    
    res.json({ success: true, message: '分类创建成功', id: result.insertId });
  } catch (error) {
    console.error('创建分类错误:', error);
    res.status(500).json({ success: false, message: '服务器内部错误' });
  }
});

// 删除分类
app.delete('/api/categories/:id', authenticateToken, async (req, res) => {
  try {
    // 检查是否被使用
    const [usage] = await db.execute('SELECT COUNT(*) as count FROM records WHERE category_id = ? AND user_id = ?', [req.params.id, req.user.id]);
    if (usage[0].count > 0) {
      return res.status(400).json({ success: false, message: '该分类正在使用中，无法删除' });
    }
    
    await db.execute('DELETE FROM categories WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
    res.json({ success: true, message: '分类删除成功' });
  } catch (error) {
    console.error('删除分类错误:', error);
    res.status(500).json({ success: false, message: '服务器内部错误' });
  }
});

// 管理员创建用户
app.post('/api/users', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: '无权限' });
    }
    
    const { username, password, email, role } = req.body;
    if (!username || !password) {
      return res.status(400).json({ success: false, message: '用户名和密码必填' });
    }
    
    const bcrypt = require('bcryptjs');
    const hashedPassword = await bcrypt.hash(password, 10);
    
    const [result] = await db.execute(
      'INSERT INTO users (username, password, email, role) VALUES (?, ?, ?, ?)',
      [username, hashedPassword, email || `${username}@example.com`, role || 'user']
    );
    
    res.json({ success: true, message: '用户创建成功', id: result.insertId });
  } catch (error) {
    console.error('创建用户错误:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ success: false, message: '用户名已存在' });
    }
    res.status(500).json({ success: false, message: '服务器内部错误' });
  }
});

// 管理员更新用户
app.put('/api/users/:id', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: '无权限' });
    }
    
    const { email, role } = req.body;
    
    await db.execute(
      'UPDATE users SET email = ?, role = ? WHERE id = ?',
      [email, role, req.params.id]
    );
    
    res.json({ success: true, message: '用户更新成功' });
  } catch (error) {
    console.error('更新用户错误:', error);
    res.status(500).json({ success: false, message: '服务器内部错误' });
  }
});

// 管理员删除用户
app.delete('/api/users/:id', authenticateToken, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: '无权限' });
    }
    
    // 不能删除自己
    if (parseInt(req.params.id) === req.user.id) {
      return res.status(400).json({ success: false, message: '不能删除当前登录用户' });
    }
    
    await db.execute('DELETE FROM users WHERE id = ?', [req.params.id]);
    res.json({ success: true, message: '用户删除成功' });
  } catch (error) {
    console.error('删除用户错误:', error);
    res.status(500).json({ success: false, message: '服务器内部错误' });
  }
});

// AI记账功能
app.post('/api/ai/accounting', authenticateToken, async (req, res) => {
  try {
    const { description } = req.body;
    
    // 简单的 AI 分析（模拟）
    const analysis = {
      amount: Math.floor(Math.random() * 500) + 50,
      type: Math.random() > 0.5 ? 'expense' : 'income',
      category: Math.random() > 0.5 ? '餐饮' : '交通',
      paymentMethod: Math.random() > 0.5 ? '支付宝' : '微信',
      confidence: Math.random() * 0.3 + 0.7, // 70%-100%
      suggestions: [
        '建议记录为日常支出',
        '可以考虑设置月度预算'
      ]
    };
    
    res.json({
      success: true,
      message: 'AI记账分析完成',
      description,
      analysis,
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('AI记账错误:', error);
    res.status(500).json({
      success: false,
      message: '服务器内部错误'
    });
  }
});

// 测试 API
app.get('/api/test', (req, res) => {
  res.json({
    success: true,
    message: '记账系统后端服务运行正常',
    endpoints: [
      'GET /api/health - 健康检查',
      'POST /api/auth/login - 用户登录',
      'GET /api/users - 获取用户列表',
      'POST /api/ai/accounting - AI记账',
      'GET /api/test - 测试接口'
    ],
    test_accounts: [
      { username: 'admin', password: 'accounting123', role: 'admin' },
      { username: 'user1', password: 'accounting123', role: 'user' },
      { username: 'user2', password: 'accounting123', role: 'user' }
    ]
  });
});

// 静态文件服务（前端页面）
const path = require('path');
app.use(express.static(path.join(__dirname, '../frontend-dynamic')));

// SPA fallback - 返回 index.html 用于路由（注意：放在 API 路由之后）
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../frontend-dynamic/index.html'));
});

// 错误处理
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    success: false,
    message: '服务器内部错误',
    error: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

// 启动服务器
async function startServer() {
  try {
    // 初始化数据库
    await initDb();
    
    // 启动 Express 服务器
    app.listen(PORT, () => {
      console.log(`✅ 记账系统后端服务已启动`);
      console.log(`📡 服务地址: http://localhost:${PORT}`);
      console.log(`🌐 外部访问: http://111.231.1.180:${PORT}`);
      console.log(`🔗 健康检查: http://localhost:${PORT}/api/health`);
      console.log(`📝 测试接口: http://localhost:${PORT}/api/test`);
      console.log(`👤 测试账号: admin / accounting123`);
    });
  } catch (error) {
    console.error('❌ 服务器启动失败:', error);
    process.exit(1);
  }
}

// 启动服务
startServer();