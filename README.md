# 飞书扫码抽奖系统

这是一个基于飞书扫码的年会抽奖系统，用户可以通过飞书扫描二维码参与抽奖，参与人员信息会以瀑布流形式实时显示在页面上。
<img width="2419" height="2267" alt="image" src="https://github.com/user-attachments/assets/2b0ea3c5-7fa4-40fa-84de-53ba78b6dac4" />



## 功能特性

- ✅ 飞书扫码参与抽奖
- ✅ 实时展示参与人员（瀑布流折叠式设计）
- ✅ 奖品配置和管理
- ✅ 随机抽奖功能
- ✅ 中奖记录管理
- ✅ 导出中奖名单到 Excel
- ✅ 炫酷的抽奖动画和特效
- ✅ Docker 一键部署

## 快速开始

### 前置要求

- Docker (版本 20.10 或更高)
- Docker Compose (版本 2.0 或更高)
- 飞书企业账号

### 1. 配置飞书应用

#### 1.1 创建飞书应用

1. 访问 [飞书开放平台](https://open.feishu.cn/)
2. 登录并进入"开发者后台"
3. 点击"创建企业自建应用"
4. 填写应用名称，例如"年会抽奖系统"

#### 1.2 获取应用凭证

1. 在应用详情页面，找到"凭证与基础信息"
2. 记录 `App ID` 和 `App Secret`

#### 1.3 配置应用权限

1. 进入"权限管理"
2. 申请并开启以下权限：
   - `contact:user.base:readonly` - 获取用户基础信息（**必需**）

**重要**：该权限为用户授权权限，在用户扫码登录时授权。不需要申请应用身份权限。

#### 1.4 配置回调地址

1. 进入"安全设置" → "重定向 URL"
2. 添加回调地址：`http://your-ip-or-domain:3000/api/feishu/callback`
   - 例如：`http://1.1.21.1:3000/api/feishu/callback`

#### 1.5 发布应用

1. 进入"版本管理与发布"
2. 创建版本并提交审核（企业自建应用通常秒通过）
3. 审核通过后发布应用
4. 设置应用可见范围为"全员可用"

### 2. 配置环境变量

编辑 `docker-compose.yml` 文件，在 `backend` 服务的 `environment` 部分填写您的飞书应用信息：

```yaml
services:
  backend:
    environment:
      - NODE_ENV=production
      - FEISHU_APP_ID=cli_your_app_id_here              # 替换为您的 App ID
      - FEISHU_APP_SECRET=your_app_secret_here          # 替换为您的 App Secret
      - FEISHU_REDIRECT_URI=http://your-ip-or-domain:3000/api/feishu/callback  # 替换为您的回调地址
```

**重要提示**：
- 将 `your-ip-or-domain` 替换为您的实际服务器 IP 或域名
- 回调地址必须与飞书开放平台配置的地址完全一致
- 环境变量配置在 `docker-compose.yml` 中，无需额外的 `.env` 文件

### 3. 启动服务

使用 Docker Compose 一键启动：

```bash
# 构建并启动服务
docker compose up -d

# 查看服务状态
docker compose ps

# 查看日志
docker compose logs -f
```

### 4. 访问系统

服务启动后，通过浏览器访问：

- **前端页面**：`http://your-ip-or-domain:8080`
- **后端 API**：`http://your-ip-or-domain:3000/api`

将 `your-ip-or-domain` 替换为您的实际服务器 IP 或域名。

## 系统架构

```
lottery/
├── docker-compose.yml    # Docker Compose 配置（包含环境变量）
├── README.md             # 项目说明文档
├── frontend/             # 前端服务
│   ├── lottery.html      # 前端页面
│   ├── nginx.conf       # Nginx 配置
│   └── Dockerfile.frontend # 前端 Dockerfile
└── server/               # 后端服务
    ├── server.js         # 服务器主程序
    ├── participants.json # 参与人员数据
    ├── package.json      # 依赖配置
    └── Dockerfile.backend # 后端 Dockerfile
```

## 使用说明

### 参与抽奖

1. 打开抽奖页面 `http://your-ip-or-domain:8080`
2. 点击右上角"扫码参与"按钮
3. 使用飞书扫描二维码并授权
4. 参与成功后，人员信息会显示在页面底部折叠区域

### 配置奖品

1. 点击右上角"奖品"按钮
2. 输入奖品名称（如：一等奖）和中奖人数
3. 点击"添加奖品"
4. 可以添加多个不同的奖品

### 开始抽奖

1. 在"抽奖控制"区域选择要抽取的奖品
2. 设置本次抽取人数
3. 点击"开始抽奖"按钮
4. 中间屏幕会快速滚动参与人员姓名
5. 点击"停止"按钮确定中奖人员
6. 系统会播放烟花和彩带特效

### 管理中奖记录

- 中奖人员会显示在"中奖人员列表"区域
- 可以点击删除按钮取消某人的中奖资格
- 被删除的中奖人员可以继续参与后续抽奖

### 导出中奖名单

点击右上角"导出抽奖结果"按钮，会自动下载包含所有中奖人员的 Excel 文件。

### 查看参与人员

页面底部有"参与人员"折叠区域：
- 点击标题栏可以展开/收起
- 显示所有参与人员的头像、姓名、部门等信息
- 默认收起状态，节省页面空间

## Docker 管理命令

### 查看服务状态

```bash
# 查看所有容器状态
docker compose ps

# 查看后端日志
docker compose logs backend

# 查看前端日志
docker compose logs frontend

# 实时查看所有日志
docker compose logs -f
```

### 重启服务

```bash
# 重启所有服务
docker compose restart

# 重启后端服务
docker compose restart backend

# 重启前端服务
docker compose restart frontend
```

### 停止服务

```bash
# 停止所有服务
docker compose down

# 停止服务并删除数据卷
docker compose down -v
```

### 更新代码后重新部署

```bash
# 停止服务
docker compose down

# 重新构建镜像（不使用缓存）
docker compose build --no-cache

# 启动服务
docker compose up -d
```

## API 接口

后端提供以下 API 接口：

| 方法   | 路径                      | 说明               |
| ------ | ------------------------- | ------------------ |
| GET    | `/api/feishu/qr`          | 获取飞书二维码 URL |
| GET    | `/api/feishu/callback`    | 飞书扫码回调地址   |
| GET    | `/api/participants`       | 获取参与人员列表   |
| DELETE | `/api/participants`       | 清空参与人员列表   |
| GET    | `/api/health`             | 健康检查           |

## 数据持久化

- **参与人员数据**：存储在 `server/participants.json` 文件中
- **奖品和中奖记录**：存储在浏览器的 localStorage 中
- **数据备份**：建议定期备份 `server/participants.json` 文件

通过 Docker Volume 挂载，容器重启后数据不会丢失。

## 故障排查

### 二维码无法加载

1. 检查后端容器是否正常运行：`docker compose ps backend`
2. 检查 `docker-compose.yml` 文件中的飞书应用配置是否正确
3. 查看后端日志：`docker compose logs backend`
4. 检查浏览器控制台是否有错误信息

### 扫码后提示没有权限

1. 检查飞书应用是否已发布
2. 检查应用可见范围是否包含当前用户
3. 在飞书开放平台查看应用状态

### 扫码后报错 400

1. 检查飞书应用回调地址配置是否正确
2. 确认回调地址与 `docker-compose.yml` 中的 `FEISHU_REDIRECT_URI` 一致
3. 检查飞书应用权限是否已开启
4. 查看后端日志：`docker compose logs backend`

### 参与人员不显示

1. 刷新页面
2. 检查浏览器控制台是否有错误
3. 检查后端服务是否正常运行：`docker compose ps`
4. 查看网络请求是否成功（F12 查看网络标签）

### 容器无法启动

1. 检查 Docker 是否正常运行：`docker --version`
2. 检查端口是否被占用：`netstat -tuln | grep -E '8080|3000'`
3. 查看容器日志：`docker compose logs`
4. 检查 `docker-compose.yml` 文件中的环境变量配置是否正确

## 生产环境建议

### 端口配置

默认配置：
- 前端：8080 端口
- 后端：3000 端口

如需修改端口，编辑 `docker-compose.yml` 中的端口映射：

```yaml
frontend:
  ports:
    - "80:80"  # 将 8080 改为其他端口

backend:
  ports:
    - "3001:3000"  # 将 3000 改为其他端口
```

### HTTPS 配置

建议在生产环境使用反向代理（如 Nginx、Caddy）配置 HTTPS：

1. 申请 SSL 证书
2. 配置反向代理到 8080 端口（前端）和 3000 端口（后端）
3. 更新飞书回调地址为 HTTPS 地址

### 资源限制

在 `docker-compose.yml` 中添加资源限制：

```yaml
services:
  backend:
    deploy:
      resources:
        limits:
          cpus: '1'
          memory: 512M
```

### 日志管理

配置日志轮转，防止日志文件过大：

```yaml
services:
  backend:
    logging:
      driver: "json-file"
      options:
        max-size: "10m"
        max-file: "3"
```

## 技术栈

- **前端**：HTML5, CSS3, JavaScript (原生)
- **后端**：Node.js + Express
- **Web 服务器**：Nginx (Alpine)
- **容器化**：Docker + Docker Compose
- **第三方服务**：飞书开放平台 OAuth 2.0

## 许可证

MIT License

## 支持

如有问题或建议，欢迎提交 Issue。
