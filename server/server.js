const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const axios = require('axios');
const fs = require('fs');
const path = require('path');
const QRCode = require('qrcode');
require('dotenv').config();

const app = express();
const PORT = 3000;

// 中间件
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// 提供静态文件服务（提供 lottery.html）
app.use(express.static(path.join(__dirname, '..')));

// 飞书应用配置（从环境变量读取）
const FEISHU_CONFIG = {
    APP_ID: process.env.FEISHU_APP_ID || 'your_app_id_here',
    APP_SECRET: process.env.FEISHU_APP_SECRET || 'your_app_secret_here',
    REDIRECT_URI: process.env.FEISHU_REDIRECT_URI || 'http://localhost:3000/api/feishu/callback'
};

// 数据存储文件
const PARTICIPANTS_FILE = path.join(__dirname, 'participants.json');

// 读取参与人员数据
function loadParticipants() {
    try {
        if (fs.existsSync(PARTICIPANTS_FILE)) {
            const data = fs.readFileSync(PARTICIPANTS_FILE, 'utf8');
            return JSON.parse(data);
        }
    } catch (error) {
        console.error('读取参与人员数据失败:', error);
    }
    return [];
}

// 保存参与人员数据
function saveParticipants(participants) {
    try {
        fs.writeFileSync(PARTICIPANTS_FILE, JSON.stringify(participants, null, 2));
    } catch (error) {
        console.error('保存参与人员数据失败:', error);
    }
}

// 获取飞书应用访问令牌
async function getAppAccessToken() {
    try {
        const response = await axios.post('https://open.feishu.cn/open-apis/auth/v3/app_access_token/internal', {
            app_id: FEISHU_CONFIG.APP_ID,
            app_secret: FEISHU_CONFIG.APP_SECRET
        });

        if (response.data.code === 0) {
            return response.data.app_access_token;
        } else {
            throw new Error(`获取 access_token 失败: ${response.data.msg}`);
        }
    } catch (error) {
        console.error('获取飞书 access_token 失败:', error.message);
        throw error;
    }
}

// 生成短链接
async function generateShortUrl(longUrl) {
    try {
        console.log('开始生成短链接，原始 URL 长度:', longUrl.length);
        console.log('原始 URL:', longUrl.substring(0, 100) + '...');

        // 使用 is.gd 服务生成短链接（免费，稳定，无预览页面）
        const response = await axios.get(`https://is.gd/create.php?format=simple&url=${encodeURIComponent(longUrl)}`, {
            timeout: 10000 // 10秒超时
        });

        console.log('is.gd 响应:', response.data);

        if (response.data && response.data.startsWith('http') && !response.data.includes('ERROR')) {
            console.log('✓ 生成短链接成功!');
            console.log('  原始 URL 长度:', longUrl.length);
            console.log('  短链接长度:', response.data.length);
            console.log('  短链接:', response.data);
            return response.data;
        } else {
            console.log('✗ 短链接服务返回无效响应:', response.data);
            throw new Error('短链接服务返回无效响应');
        }
    } catch (error) {
        console.error('✗ 生成短链接失败:', error.message);
        if (error.response) {
            console.error('  响应状态:', error.response.status);
            console.error('  响应数据:', error.response.data);
        }
        // 如果短链接失败，返回原 URL
        console.log('→ 使用原始 URL');
        return longUrl;
    }
}

// 生成飞书扫码登录 URL
async function generateFeishuQRCode() {
    try {
        const appAccessToken = await getAppAccessToken();

        const redirectUri = encodeURIComponent(FEISHU_CONFIG.REDIRECT_URI);
        const appId = FEISHU_CONFIG.APP_ID;

        // 生成飞书授权 URL
        const longUrl = `https://open.feishu.cn/open-apis/authen/v1/authorize?app_id=${appId}&redirect_uri=${redirectUri}&scope=contact%3Auser.base%3Areadonly&state=${Date.now()}`;

        console.log('飞书授权 URL 长度:', longUrl.length);

        // 直接使用原始 URL，不再生成短链接
        // 短链接服务可能导致跳转到预览页面，影响用户体验
        // 使用 errorCorrectionLevel: 'L' 可以支持更长的 URL
        const qrUrl = longUrl;

        return {
            qr_url: qrUrl,
            app_access_token: appAccessToken
        };
    } catch (error) {
        console.error('生成飞书二维码失败:', error);
        throw error;
    }
}

// 查询扫码状态（使用临时授权码获取用户信息）
async function queryUserByAuthCode(authCode) {
    try {
        const appAccessToken = await getAppAccessToken();

        const response = await axios.post(
            'https://open.feishu.cn/open-apis/authen/v1/oidc/access_token',
            {
                grant_type: 'authorization_code',
                client_id: FEISHU_CONFIG.APP_ID,
                client_secret: FEISHU_CONFIG.APP_SECRET,
                code: authCode
            },
            {
                headers: {
                    'Authorization': `Bearer ${appAccessToken}`,
                    'Content-Type': 'application/json'
                }
            }
        );

        if (response.data.code === 0) {
            const userAccessToken = response.data.data.access_token;

            // 使用 user_access_token 获取用户信息
            const userInfoResponse = await axios.get(
                'https://open.feishu.cn/open-apis/authen/v1/user_info',
                {
                    headers: {
                        'Authorization': `Bearer ${userAccessToken}`
                    }
                }
            );

            if (userInfoResponse.data.code === 0) {
                const userData = userInfoResponse.data.data;
                console.log('获取用户基本信息成功:', JSON.stringify(userData));

                // 获取用户详细信息（姓名、头像等）
                const userId = userData.user_id || userData.open_id;
                console.log('用户ID:', userId);

                if (!userId) {
                    throw new Error('无法获取用户ID');
                }

                // 直接使用基本信息，不再调用需要额外权限的 contact API
                const userName = userData.name || '未知用户';
                const userAvatar = userData.avatar_url || '';
                const userDepartment = ''; // 获取部门信息需要 contact:contact.base:readonly 权限

                console.log('使用基本用户信息:', { userName, userAvatar, userId });

                return {
                    name: userName,
                    avatar: userAvatar,
                    department: userDepartment,
                    user_id: userId
                };
            } else {
                throw new Error(`获取用户信息失败: ${userInfoResponse.data.msg}`);
            }
        } else {
            throw new Error(`获取 access_token 失败: ${response.data.msg}`);
        }
    } catch (error) {
        console.error('查询用户信息失败:', error);
        throw error;
    }
}

// API: 生成飞书二维码（返回图片）
app.get('/api/feishu/qr', async (req, res) => {
    try {
        const result = await generateFeishuQRCode();

        // 生成二维码图片
        const qrImage = await QRCode.toDataURL(result.qr_url, {
            width: 500,
            margin: 2,
            errorCorrectionLevel: 'L' // 使用最低纠错级别以支持更长的URL
        });

        console.log('二维码生成成功，URL长度:', result.qr_url.length);

        res.json({
            success: true,
            qr_image: qrImage,  // base64 格式的图片
            qr_url: result.qr_url
        });
    } catch (error) {
        console.error('生成二维码失败:', error);
        res.status(500).json({
            success: false,
            message: '生成二维码失败: ' + error.message
        });
    }
});

// API: 飞书扫码回调（处理重定向）
app.get('/api/feishu/callback', async (req, res) => {
    try {
        const { code, state } = req.query;

        if (!code) {
            return res.status(400).send('缺少授权码');
        }

        // 使用授权码获取用户信息
        const userInfo = await queryUserByAuthCode(code);

        // 检查用户是否已经参与
        const participants = loadParticipants();
        const existingParticipant = participants.find(p => p.user_id === userInfo.user_id);

        if (!existingParticipant) {
            // 添加新的参与人员
            const newParticipant = {
                id: Date.now(),
                name: userInfo.name,
                avatar: userInfo.avatar,
                department: userInfo.department,
                user_id: userInfo.user_id,
                joinTime: new Date().toISOString()
            };

            participants.push(newParticipant);
            saveParticipants(participants);

            console.log(`新用户参与抽奖: ${userInfo.name} (${userInfo.department})`);
        } else {
            console.log(`用户已参与: ${userInfo.name}`);
        }

        // 返回成功页面
        res.send(`
            <!DOCTYPE html>
            <html lang="zh-CN">
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <title>参与成功</title>
                <style>
                    body {
                        font-family: Arial, sans-serif;
                        display: flex;
                        justify-content: center;
                        align-items: center;
                        height: 100vh;
                        margin: 0;
                        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
                    }
                    .container {
                        text-align: center;
                        background: white;
                        padding: 50px;
                        border-radius: 20px;
                        box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
                    }
                    h1 {
                        color: #667eea;
                        margin-bottom: 20px;
                    }
                    p {
                        color: #333;
                        font-size: 18px;
                        margin: 10px 0;
                    }
                    .icon {
                        font-size: 80px;
                        margin-bottom: 20px;
                    }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="icon">🎉</div>
                    <h1>参与成功！</h1>
                    <p>您已成功参与抽奖</p>
                    <p>姓名: ${userInfo.name}</p>
                    ${userInfo.department ? `<p>部门: ${userInfo.department}</p>` : ''}
                    <p style="margin-top: 30px; color: #999; font-size: 14px;">您可以关闭此页面</p>
                </div>
            </body>
            </html>
        `);
    } catch (error) {
        console.error('处理回调失败:', error);
        res.status(500).send('处理失败: ' + error.message);
    }
});

// API: 获取参与人员列表
app.get('/api/participants', (req, res) => {
    const participants = loadParticipants();
    res.json(participants);
});

// API: 清空参与人员列表
app.delete('/api/participants', (req, res) => {
    saveParticipants([]);
    res.json({ success: true, message: '已清空参与人员' });
});

// API: 健康检查
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', message: '抽奖系统服务运行正常' });
});

// 启动服务器
app.listen(PORT, () => {
    console.log('=================================');
    console.log('🎉 飞书扫码抽奖系统后端服务已启动');
    console.log('=================================');
    console.log(`📡 服务运行在: http://localhost:${PORT}`);
    console.log(`🔧 API 基础路径: http://localhost:${PORT}/api`);
    console.log('');
    console.log('📋 可用的 API 端点:');
    console.log(`   GET  /api/feishu/qr          - 获取飞书二维码 URL`);
    console.log(`   GET  /api/feishu/callback     - 飞书扫码回调地址`);
    console.log(`   GET  /api/participants        - 获取参与人员列表`);
    console.log(`   DELETE /api/participants       - 清空参与人员列表`);
    console.log(`   GET  /api/health              - 健康检查`);
    console.log('');
    console.log('⚠️  重要提示:');
    console.log('   请确保在飞书开放平台配置正确的回调地址:');
    console.log(`   ${FEISHU_CONFIG.REDIRECT_URI}`);
    console.log('');
    console.log('📝 配置飞书应用:');
    console.log('   1. 在飞书开放平台创建应用');
    console.log('   2. 获取 App ID 和 App Secret');
    console.log('   3. 配置回调地址');
    console.log('   4. 在 .env 文件中设置环境变量:');
    console.log('      FEISHU_APP_ID=your_app_id');
    console.log('      FEISHU_APP_SECRET=your_app_secret');
    console.log('      FEISHU_REDIRECT_URI=http://localhost:3000/api/feishu/callback');
    console.log('=================================');
});
