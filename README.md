# WhatsApp Business 自动回复机器人 — 部署指南

这是一套基于 Meta 官方 WhatsApp Cloud API 的免费自动回复机器人，支持关键词匹配自动回复，以及"转人工"功能。

---

## 一、整体流程概览

1. 申请 Meta Business 账号 + WhatsApp Cloud API 权限
2. 把代码部署到免费云平台（如 Render）
3. 把部署后的网址配置到 Meta 后台的 Webhook
4. 测试，完成

预计耗时：第一次配置约 1-2 小时（Meta审核可能需要几天，但用测试号可以立即试用）。

---

## 二、第一步：申请 Meta WhatsApp Cloud API

1. 打开 https://developers.facebook.com/，用你的 Facebook 账号登录
2. 点击右上角「我的应用」→「创建应用」，应用类型选择「Business」
3. 创建好应用后，进入应用控制台，左侧菜单找到「WhatsApp」→点击「开始使用」
4. 系统会自动给你一个**测试号码**和**测试访问令牌**，可以直接用来测试（不需要先买号码）
5. 在「API Setup」页面，你会看到几个关键信息，记下来：
   - **Temporary access token**（临时访问令牌，24小时过期，正式使用需要生成永久令牌）
   - **Phone number ID**（电话号码ID）
   - 测试用的"收件人号码"（可以先加自己的WhatsApp号码作为测试收件人）

6. **生成永久令牌**（重要，不然24小时就要重新配置一次）：
   - 进入「应用设置」→「基本资料」，确认应用已关联 Business 账号
   - 进入「系统用户」（System Users）：Business设置 → 用户 → 系统用户 → 创建一个系统用户
   - 给该系统用户分配你的WhatsApp应用权限，生成一个**永久Token**
   - 这个永久Token就是后面要填的 `WHATSAPP_TOKEN`

---

## 三、第二步：部署代码到 Render（免费）

1. 打开 https://render.com，用 GitHub 账号注册登录（免费）
2. 把我提供的这三个文件（`index.js`、`package.json`，以及这份说明）上传到一个新的 GitHub 仓库
3. 回到 Render，点击「New +」→「Web Service」
4. 选择刚才的 GitHub 仓库，Render 会自动识别是 Node.js 项目
5. 配置：
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Instance Type**: 选择 Free（免费层）
6. 在 Render 的「Environment」标签页，添加以下环境变量：

   | 变量名 | 值 |
   |---|---|
   | `VERIFY_TOKEN` | 自己随便设一个字符串，比如 `my_secret_token_2026` |
   | `WHATSAPP_TOKEN` | 第二步生成的永久访问令牌 |
   | `PHONE_NUMBER_ID` | Meta后台显示的电话号码ID |
   | `HUMAN_AGENT_NUMBER` | （可选）人工客服的WhatsApp号码，格式如 `60123456789`，不需要可以留空 |

7. 点击部署，等待几分钟，部署成功后 Render 会给你一个网址，类似：
   `https://your-app-name.onrender.com`

> 注意：Render 免费层有「休眠」机制，如果15分钟没有请求会自动休眠，下次请求时需要几十秒唤醒。如果对响应速度要求高，可以考虑付费层（约7美元/月），或者用一个免费的"保活"服务定时访问你的网址。

---

## 四、第三步：在 Meta 后台配置 Webhook

1. 回到 Meta 开发者后台，进入你的应用 →「WhatsApp」→「Configuration」
2. 找到「Webhook」设置，点击「Edit」
3. 填写：
   - **Callback URL**: `https://your-app-name.onrender.com/webhook`（用你Render的实际网址）
   - **Verify Token**: 填写你在Render环境变量里设置的 `VERIFY_TOKEN`（必须完全一致）
4. 点击「Verify and Save」，如果配置正确会显示验证成功
5. 在 Webhook 字段列表中，订阅 `messages` 字段（勾选即可）

---

## 五、第四步：测试

1. 用你自己的手机 WhatsApp，给 Meta 测试号码发一条消息，比如发"你好"
2. 应该会收到机器人自动回复
3. 试着发"价格""物流""转人工"等关键词，看是否触发对应回复

---

## 六、如何修改自动回复内容

打开 `index.js`，找到 `rules` 这个数组，每一项是一组规则：

```javascript
{
  keywords: ["价格", "多少钱", "报价"],  // 触发词，命中任意一个就会回复
  reply: "您好！请问您想咨询哪款产品的价格呢？",  // 对应的回复内容
},
```

你可以直接增加、修改、删除这些规则块，改完后重新推送到 GitHub，Render 会自动重新部署。

---

## 七、关于免费额度

- Meta WhatsApp Cloud API：每月有一定数量的免费"服务对话"额度（具体数字会变化，建议在 Meta 开发者后台的「Pricing」页面查看你账号下的最新数字），超出后按对话计费
- Render 免费层：每月750小时运行时间，对单个项目长期跑是够用的，但有休眠机制（见上文）

---

## 八、后续可以升级的方向（如果你需要我再帮你做）

- 多轮对话（比如先问"想咨询哪类产品"，再根据回答细分）
- 接入图片/文件自动发送（比如自动发产品目录PDF）
- 把转人工请求同步到你们的Slack/邮箱/CRM系统
- 接入简单的"知识库+AI"模式，用Claude API做更智能的语义理解而不只是关键词匹配
