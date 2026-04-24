# 全球多节点电商平台系统

一个支持多节点部署、AI 自动翻译、商品采集的现代化全球电商平台系统。专为解决跨国电商运营难题而设计。

## 核心功能

### 1. 多节点数据双向同步
- 支持任意数量节点间的数据双向同步
- 多条记录打包同步，大幅提升效率
- 校验和验证确保数据完整性
- 自动重试机制处理网络波动
- 同步日志记录完整审计 trail

### 2. API Key 验证与安全
- 基于 API Key 的身份验证
- 权限控制（读/写/同步）
- HTTPS 加密传输支持
- 速率限制防止滥用
- 过期日期和使用统计

### 3. AI 自动翻译
- 支持 OpenAI GPT 和 Google Translate
- 多语言自动翻译（10+ 语言）
- 产品名称和描述自动翻译
- 翻译历史记录和缓存
- 批量翻译功能

### 4. 商品采集
- 支持多个主流电商平台：
  - Amazon
  - eBay
  - AliExpress
  - 淘宝/天猫
  - 京东
  - Walmart
  - Best Buy
- 浏览器渲染支持动态页面
- 智能数据提取
- 自动生成 SKU
- 批量采集功能

## 技术栈

- **后端**: Node.js + Express.js
- **数据库**: PostgreSQL (Sequelize ORM)
- **缓存/消息队列**: Redis
- **浏览器自动化**: Puppeteer
- **HTTP 客户端**: Axios
- **日志**: Winston
- **容器化**: Docker + Docker Compose
- **反向代理**: Nginx

## 项目结构

```
├── src/
│   ├── config/              # 配置文件
│   │   ├── index.js         # 主配置
│   │   ├── database.js      # 数据库配置
│   │   └── redis.js         # Redis 配置
│   ├── middleware/          # 中间件
│   │   └── apiKeyAuth.js    # API Key 验证
│   ├── models/              # 数据模型
│   │   ├── index.js         # 模型索引
│   │   ├── Node.js          # 节点模型
│   │   ├── Product.js       # 产品模型
│   │   ├── ApiKey.js        # API Key 模型
│   │   └── SyncLog.js       # 同步日志模型
│   ├── routes/              # 路由
│   │   ├── index.js         # 路由索引
│   │   ├── sync.js          # 同步路由
│   │   ├── translation.js   # 翻译路由
│   │   ├── scraper.js       # 采集路由
│   │   ├── products.js      # 产品路由
│   │   └── nodes.js         # 节点路由
│   ├── services/            # 业务逻辑
│   │   ├── SyncService.js   # 同步服务
│   │   ├── TranslationService.js # 翻译服务
│   │   └── ScraperService.js # 采集服务
│   ├── utils/               # 工具函数
│   │   └── logger.js        # 日志工具
│   └── index.js             # 主入口
├── nginx/                   # Nginx 配置
│   └── nginx.conf           # Nginx 配置文件
├── .env.example             # 环境变量示例
├── .gitignore               # Git 忽略文件
├── Dockerfile               # Docker 构建文件
├── docker-compose.yml       # Docker Compose 配置
└── package.json             # 项目依赖
```

## 快速开始

### 环境要求

- Node.js >= 18.0.0
- PostgreSQL >= 13.0
- Redis >= 6.0
- Docker (可选，推荐)

### 安装步骤

1. **克隆项目**
```bash
git clone <repository-url>
cd 4195
```

2. **安装依赖**
```bash
npm install
```

3. **配置环境变量**
```bash
cp .env.example .env
# 编辑 .env 文件，配置数据库、Redis 等参数
```

4. **启动数据库服务**
```bash
# 使用 Docker 启动 PostgreSQL 和 Redis
docker-compose up -d postgres redis
```

5. **启动应用**
```bash
# 开发模式
npm run dev

# 生产模式
npm start
```

### 使用 Docker 部署

1. **构建并启动所有服务**
```bash
docker-compose up -d --build
```

2. **查看服务状态**
```bash
docker-compose ps
```

3. **查看日志**
```bash
docker-compose logs -f
```

4. **停止服务**
```bash
docker-compose down
```

## API 文档

### 健康检查
```
GET /api/health
```

### 同步 API

#### 接收同步包
```
POST /api/sync/receive
Headers: x-api-key: <api-key>
Body: { "version": "1.0", "records": [...], "checksum": "..." }
```

#### 推送到指定节点
```
POST /api/sync/push
Headers: x-api-key: <api-key>
Body: { "nodeId": "<node-id>" }
```

#### 推送到所有节点
```
POST /api/sync/push-all
Headers: x-api-key: <api-key>
```

#### 获取同步状态
```
GET /api/sync/status
Headers: x-api-key: <api-key>
```

### 翻译 API

#### 翻译文本
```
POST /api/translation/text
Headers: x-api-key: <api-key>
Body: { "text": "Hello", "targetLanguage": "zh", "sourceLanguage": "en" }
```

#### 翻译产品
```
POST /api/translation/product
Headers: x-api-key: <api-key>
Body: { "product": {...}, "targetLanguage": "zh" }
```

#### 批量翻译产品
```
POST /api/translation/products
Headers: x-api-key: <api-key>
Body: { "products": [...], "targetLanguage": "zh" }
```

#### 获取支持的语言
```
GET /api/translation/languages
Headers: x-api-key: <api-key>
```

### 采集 API

#### 采集单个商品
```
POST /api/scraper/scrape
Headers: x-api-key: <api-key>
Body: { "url": "https://...", "useBrowser": false, "platform": "amazon" }
```

#### 批量采集商品
```
POST /api/scraper/scrape-batch
Headers: x-api-key: <api-key>
Body: { "urls": ["...", "..."], "useBrowser": false }
```

#### 采集并保存到数据库
```
POST /api/scraper/scrape-and-save
Headers: x-api-key: <api-key>
Body: { "url": "https://...", "useBrowser": false }
```

#### 获取支持的平台
```
GET /api/scraper/platforms
Headers: x-api-key: <api-key>
```

### 产品 API

#### 获取产品列表
```
GET /api/products?page=1&limit=20&search=keyword
Headers: x-api-key: <api-key>
```

#### 获取产品详情
```
GET /api/products/:id
Headers: x-api-key: <api-key>
```

#### 创建产品
```
POST /api/products
Headers: x-api-key: <api-key>
Body: { "sku": "PROD001", "name": "Product Name", "price": 99.99, ... }
```

#### 更新产品
```
PUT /api/products/:id
Headers: x-api-key: <api-key>
Body: { "price": 89.99, ... }
```

#### 删除产品
```
DELETE /api/products/:id
Headers: x-api-key: <api-key>
```

### 节点管理 API

#### 获取节点列表
```
GET /api/nodes
Headers: x-api-key: <api-key>
```

#### 获取节点详情
```
GET /api/nodes/:id
Headers: x-api-key: <api-key>
```

#### 创建节点
```
POST /api/nodes
Headers: x-api-key: <api-key>
Body: { "name": "Node 2", "url": "https://node2.example.com", "apiKey": "..." }
```

#### 更新节点
```
PUT /api/nodes/:id
Headers: x-api-key: <api-key>
Body: { "status": "maintenance", ... }
```

#### 删除节点
```
DELETE /api/nodes/:id
Headers: x-api-key: <api-key>
```

#### 测试节点连接
```
POST /api/nodes/:id/test-connection
Headers: x-api-key: <api-key>
```

## 配置说明

### 环境变量

| 变量名 | 说明 | 默认值 |
|--------|------|--------|
| PORT | 服务端口 | 3000 |
| NODE_ENV | 运行环境 | development |
| DB_HOST | 数据库主机 | localhost |
| DB_PORT | 数据库端口 | 5432 |
| DB_NAME | 数据库名 | ecommerce_platform |
| DB_USER | 数据库用户 | postgres |
| DB_PASSWORD | 数据库密码 | - |
| REDIS_HOST | Redis 主机 | localhost |
| REDIS_PORT | Redis 端口 | 6379 |
| JWT_SECRET | JWT 密钥 | - |
| HTTPS_ENABLED | 启用 HTTPS | false |
| SYNC_BATCH_SIZE | 同步批次大小 | 100 |
| TRANSLATION_PROVIDER | 翻译提供商 | openai |
| OPENAI_API_KEY | OpenAI API Key | - |
| GOOGLE_TRANSLATE_API_KEY | Google 翻译 API Key | - |

### 多节点部署

1. **配置节点信息**
在每个节点上配置其他节点的连接信息：
```env
PEER_NODES=[{"id":"node2","url":"https://node2.example.com","apiKey":"node2_api_key"}]
```

2. **同步机制**
- 节点间通过 API 进行双向同步
- 使用校验和确保数据完整性
- 支持批量同步提高效率
- 自动重试处理网络故障

3. **数据一致性**
- 基于时间戳的冲突解决
- 最新数据优先原则
- 同步审计日志
- 手动冲突解决接口

## 安全考虑

### API Key 管理
- 使用强随机 API Key
- 定期轮换 API Key
- 限制 API Key 权限
- 监控 API Key 使用情况

### 数据安全
- HTTPS 加密传输
- 敏感配置使用环境变量
- 数据库连接加密
- 输入验证和 SQL 注入防护

### 访问控制
- 基于 API Key 的身份验证
- 细粒度权限控制
- 速率限制防止滥用
- 请求日志审计

## 性能优化

### 数据同步
- 批量同步减少网络往返
- 增量同步只处理变更数据
- 并行同步多个节点
- 异步队列处理同步任务

### 翻译服务
- 翻译结果缓存
- 批量翻译 API 调用
- 语言检测优化
- 错误重试机制

### 商品采集
- 并发请求控制
- 请求重试和超时
- 浏览器池复用
- 数据提取缓存

## 监控和日志

### 日志
- 结构化日志记录
- 多日志级别支持
- 文件轮转和压缩
- 错误堆栈追踪

### 健康检查
- `/api/health` 端点
- Docker 健康检查
- 数据库连接监控
- Redis 连接监控

## 许可证

MIT License

## 贡献

欢迎提交 Issue 和 Pull Request 来改进这个项目。

## 支持

如有问题或建议，请联系技术支持团队。
