# 手表型号与价格分析（Vercel 免构建版）

这是一个无需安装 npm 依赖、可直接部署到 Vercel 的网站。用户上传两张截图后，网站会调用 OpenAI Responses API，识别手表型号并分析近30天价格走势。

## 项目结构

- `index.html`：中文网页
- `styles.css`：响应式样式
- `app.js`：图片预览、浏览器压缩、结果展示和走势图
- `api/analyze.js`：Vercel Serverless Function，服务器端调用 OpenAI
- `vercel.json`：Vercel 配置

## 部署

1. 将本项目的全部文件上传到 GitHub 仓库根目录。
2. 在 Vercel 中导入该仓库。
3. 在 Environment Variables 添加：
   - `OPENAI_API_KEY`：你的 OpenAI API Key
   - `OPENAI_MODEL`：可选，默认 `gpt-5-mini`
4. 点击 Deploy。

Vercel 的 Framework Preset 显示 `Other` 是正常的，因为这是零依赖静态网站 + Serverless Function，不是 Next.js。

## 安全说明

- API Key 只放在 Vercel 环境变量里，不要写入网页或提交到 GitHub。
- 图片在浏览器中压缩后提交，服务器不会长期保存。
- 公开网站会消耗你的 OpenAI API 额度；如需对外开放，建议后续增加登录或访问密码。

## 本地检查

项目不需要安装依赖。可用以下命令检查 JavaScript 语法：

```bash
node --check app.js
node --check api/analyze.js
```
