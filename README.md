# 在线记账管理系统

一个功能完整的在线记账管理系统，支持多用户登录、收入支出记账、统计分析图表、AI智能记账等功能。

## 🎯 功能特性

### 核心功能
- ✅ **多用户登录** - 支持不同账号独立记账
- ✅ **收支记账** - 记录收入、支出，支持多种支付方式
- ✅ **类别管理** - 自定义收入/支出类别
- ✅ **标签管理** - 为记账记录添加标签
- ✅ **预算管理** - 设置月度/年度预算
- ✅ **定期记账** - 支持定期自动记账

### 统计分析
- 📊 **收支图表** - 饼图、柱状图、折线图展示
- 📈 **趋势分析** - 月度、年度收支趋势
- 📋 **报表导出** - 支持 Excel、PDF 导出
- 🔔 **预算提醒** - 预算超支提醒

### AI 功能
- 🤖 **AI 记账** - 通过自然语言描述自动记账
- 📱 **语音记账** - 支持语音输入记账
- 📷 **图片识别** - 识别发票图片自动记账
- 💡 **智能建议** - 基于历史数据的记账建议

### 系统管理
- 👥 **用户管理** - 管理员管理用户账号
- 🔐 **权限控制** - 基于角色的访问控制
- 📁 **数据备份** - 自动备份和恢复
- 📊 **系统监控** - 实时监控系统状态

## 🏗️ 技术架构

### 后端技术栈
- **Java 17** - 编程语言
- **Spring Boot 3.2** - 后端框架
- **Spring Security** - 安全认证
- **Spring Data JPA** - 数据持久化
- **MySQL 8.0** - 数据库
- **Redis** - 缓存和会话管理
- **JWT** - 令牌认证
- **Swagger/OpenAPI** - API 文档

### 前端技术栈
- **Vue 3** - 前端框架
- **TypeScript** - 类型安全
- **Element Plus** - UI 组件库
- **Vue Router** - 路由管理
- **Pinia** - 状态管理
- **ECharts** - 图表库
- **Axios** - HTTP 客户端

### 部署架构
- **Docker** - 容器化部署
- **Docker Compose** - 多容器编排
- **Nginx** - 反向代理和负载均衡
- **Prometheus** - 监控指标收集
- **Grafana** - 监控仪表板

## 🚀 快速开始

### 环境要求
- JDK 17+
- Node.js 18+
- Docker 20.10+
- MySQL 8.0+
- Redis 7.0+

### 1. 克隆项目
```bash
git clone https://github.com/yourusername/accounting-system.git
cd accounting-system
```

### 2. 数据库初始化
```bash
# 创建数据库
mysql -u root -p < database/schema.sql

# 或使用 Docker
cd deploy
docker-compose up -d mysql
```

### 3. 启动后端服务
```bash
cd backend
mvn clean package
java -jar target/accounting-system-1.0.0.jar

# 或使用 Docker
docker-compose up -d backend
```

### 4. 启动前端服务
```bash
cd frontend
npm install
npm run dev

# 或使用 Docker
docker-compose up -d frontend
```

### 5. 访问系统
- 前端地址：http://localhost:8080
- 后端 API：http://localhost:8081
- API 文档：http://localhost:8081/swagger-ui.html
- 监控面板：http://localhost:3000 (用户名: admin, 密码: admin123)

## 📁 项目结构

```
accounting-system/
├── backend/                    # Spring Boot 后端
│   ├── src/main/java/com/accounting/
│   │   ├── config/            # 配置类
│   │   ├── controller/        # 控制器
│   │   ├── service/           # 服务层
│   │   ├── repository/        # 数据访问层
│   │   ├── entity/            # 实体类
│   │   ├── dto/               # 数据传输对象
│   │   ├── security/          # 安全配置
│   │   └── util/              # 工具类
│   └── src/main/resources/
│       ├── application.yml    # 应用配置
│       └── sql/               # SQL 脚本
├── frontend/                  # Vue 前端
│   ├── src/
│   │   ├── api/              # API 接口
│   │   ├── assets/           # 静态资源
│   │   ├── components/       # 组件
│   │   ├── router/           # 路由配置
│   │   ├── store/            # 状态管理
│   │   ├── views/            # 页面组件
│   │   └── utils/            # 工具函数
│   └── public/               # 公共资源
├── database/                  # 数据库脚本
│   ├── schema.sql            # 数据库结构
│   └── data.sql              # 初始数据
├── deploy/                    # 部署配置
│   ├── docker-compose.yml    # Docker 编排
│   ├── nginx/                # Nginx 配置
│   └── monitoring/           # 监控配置
└── docs/                     # 文档
```

## 🔧 配置说明

### 后端配置 (application.yml)
```yaml
spring:
  datasource:
    url: jdbc:mysql://localhost:3306/accounting_system
    username: root
    password: root123456
  
app:
  jwt:
    secret: your-jwt-secret-key
    expiration: 86400000  # 24小时
  
  ai:
    enabled: true
    provider: openai
    api-key: ${AI_API_KEY}
```

### 前端配置 (vite.config.ts)
```typescript
export default defineConfig({
  server: {
    port: 8080,
    proxy: {
      '/api': {
        target: 'http://localhost:8081',
        changeOrigin: true,
      },
    },
  },
})
```

## 📊 API 接口

### 认证接口
- `POST /api/auth/login` - 用户登录
- `POST /api/auth/register` - 用户注册
- `POST /api/auth/refresh` - 刷新令牌
- `POST /api/auth/logout` - 用户登出

### 用户接口
- `GET /api/users/profile` - 获取用户信息
- `PUT /api/users/profile` - 更新用户信息
- `PUT /api/users/password` - 修改密码

### 记账接口
- `GET /api/records` - 获取记账记录列表
- `POST /api/records` - 创建记账记录
- `GET /api/records/{id}` - 获取记账记录详情
- `PUT /api/records/{id}` - 更新记账记录
- `DELETE /api/records/{id}` - 删除记账记录
- `POST /api/records/ai` - AI 智能记账

### 类别接口
- `GET /api/categories` - 获取类别列表
- `POST /api/categories` - 创建类别
- `PUT /api/categories/{id}` - 更新类别
- `DELETE /api/categories/{id}` - 删除类别

### 统计接口
- `GET /api/statistics/daily` - 每日统计
- `GET /api/statistics/monthly` - 月度统计
- `GET /api/statistics/yearly` - 年度统计
- `GET /api/statistics/category` - 类别统计
- `GET /api/reports/export` - 导出报表

## 🧪 测试账号

### 管理员账号
- 用户名：admin
- 密码：admin123
- 邮箱：admin@example.com

### 普通用户
- 用户名：user1
- 密码：user123
- 邮箱：user1@example.com

## 🔒 安全特性

- **JWT 认证** - 无状态令牌认证
- **密码加密** - BCrypt 密码加密
- **SQL 注入防护** - 使用参数化查询
- **XSS 防护** - 输入过滤和输出编码
- **CSRF 防护** - 跨站请求伪造防护
- **速率限制** - API 调用频率限制
- **审计日志** - 操作日志记录

## 📈 性能优化

### 数据库优化
- 索引优化
- 查询缓存
- 读写分离
- 分库分表

### 应用优化
- 二级缓存
- 异步处理
- 连接池
- 压缩传输

### 前端优化
- 代码分割
- 懒加载
- 图片优化
- 缓存策略

## 🐳 Docker 部署

### 构建镜像
```bash
# 构建后端镜像
cd backend
docker build -t accounting-backend:latest .

# 构建前端镜像
cd frontend
docker build -t accounting-frontend:latest .
```

### 启动所有服务
```bash
cd deploy
docker-compose up -d
```

### 查看日志
```bash
# 查看所有服务日志
docker-compose logs -f

# 查看特定服务日志
docker-compose logs -f backend
```

### 停止服务
```bash
docker-compose down
```

## 📱 移动端支持

系统支持响应式设计，可在以下设备上正常使用：
- 📱 手机端 (375px+)
- 📱 平板端 (768px+)
- 💻 桌面端 (1024px+)

## 🤝 贡献指南

1. Fork 项目
2. 创建功能分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 创建 Pull Request

## 📄 许可证

本项目采用 MIT 许可证 - 查看 [LICENSE](LICENSE) 文件了解详情。

## 📞 支持与联系

- 📧 邮箱：support@accounting.com
- 💬 问题反馈：[GitHub Issues](https://github.com/yourusername/accounting-system/issues)
- 📚 文档：[在线文档](https://docs.accounting.com)

## 🙏 致谢

感谢以下开源项目的支持：
- [Spring Boot](https://spring.io/projects/spring-boot)
- [Vue.js](https://vuejs.org/)
- [Element Plus](https://element-plus.org/)
- [ECharts](https://echarts.apache.org/)
- [Docker](https://www.docker.com/)

---

**在线记账管理系统** © 2026 - 由 [Your Name] 创建和维护