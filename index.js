/**
 * WhatsApp Business 自动回复机器人
 * 基于 Meta WhatsApp Cloud API
 * 功能：关键词匹配自动回复 + 转人工
 */

const express = require("express");
const axios = require("axios");
const app = express();
app.use(express.json());

// ====== 配置区（这些值从环境变量读取，部署时填写） ======
const VERIFY_TOKEN = process.env.VERIFY_TOKEN || "my_verify_token_123"; // 自己设定一个，Meta后台配置webhook时要用
const WHATSAPP_TOKEN = process.env.WHATSAPP_TOKEN; // Meta后台生成的永久访问令牌
const PHONE_NUMBER_ID = process.env.PHONE_NUMBER_ID; // Meta后台的电话号码ID
const HUMAN_AGENT_NUMBER = process.env.HUMAN_AGENT_NUMBER || ""; // 客服人工号码，用于转接提醒（可选）

// 记录哪些用户已经请求转人工，避免机器人重复打扰
const humanHandoffUsers = new Set();

// ====== 关键词回复规则（在这里增删改你的常见问题） ======
const rules = [
  {
    keywords: ["价格", "多少钱", "报价", "price"],
    reply: "您好！请问您想咨询哪款产品的价格呢？可以告诉我产品名称和大概采购数量，我们会为您提供详细报价。",
  },
  {
    keywords: ["物流", "发货", "几天到", "快递", "shipping"],
    reply: "一般情况下，订单会在付款确认后1-3个工作日内发货，物流时效根据地区不同约3-7天送达。如需查询具体订单状态，请提供订单号。",
  },
  {
    keywords: ["退货", "退款", "换货", "refund", "return"],
    reply: "我们支持7天无理由退换货（商品未拆封/未使用）。请提供订单号和退换原因，我们会尽快为您处理。",
  },
  {
    keywords: ["起订量", "批发", "moq", "最小订购量"],
    reply: "我们的批发起订量根据产品不同有所差异，一般为50-100件起订，数量越大单价越优惠。请告诉我您感兴趣的产品，我可以提供详细的阶梯价格。",
  },
  {
    keywords: ["营业时间", "上班时间", "几点上班"],
    reply: "我们的客服在线时间为周一至周六 9:00-18:00（节假日除外）。您留言我们会尽快回复！",
  },
  {
    keywords: ["你好", "在吗", "hello", "hi"],
    reply: "您好！欢迎咨询，我是自动客服助手，可以帮您解答价格、物流、退换货等常见问题。如需人工服务，请直接回复「转人工」。",
  },
];

// 转人工触发词
const humanKeywords = ["转人工", "人工客服", "真人", "human", "agent"];

// ====== 工具函数：根据用户消息匹配回复 ======
function matchReply(text) {
  const lowerText = text.toLowerCase();

  // 先检查是否要求转人工
  if (humanKeywords.some((kw) => lowerText.includes(kw.toLowerCase()))) {
    return { type: "human" };
  }

  // 再做关键词匹配
  for (const rule of rules) {
    if (rule.keywords.some((kw) => lowerText.includes(kw.toLowerCase()))) {
      return { type: "auto", text: rule.reply };
    }
  }

  // 没匹配到任何关键词
  return {
    type: "fallback",
    text: "抱歉，我暂时没理解您的问题。您可以尝试咨询「价格」「物流」「退货」「起订量」，或者回复「转人工」联系真人客服。",
  };
}

// ====== 发送消息给用户 ======
async function sendMessage(to, text) {
  try {
    await axios.post(
      `https://graph.facebook.com/v20.0/${PHONE_NUMBER_ID}/messages`,
      {
        messaging_product: "whatsapp",
        to: to,
        type: "text",
        text: { body: text },
      },
      {
        headers: {
          Authorization: `Bearer ${WHATSAPP_TOKEN}`,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (err) {
    console.error("发送消息失败:", err.response?.data || err.message);
  }
}

// ====== Webhook 验证（Meta后台配置时会调用这个GET请求） ======
app.get("/webhook", (req, res) => {
  const mode = req.query["hub.mode"];
  const token = req.query["hub.verify_token"];
  const challenge = req.query["hub.challenge"];

  if (mode === "subscribe" && token === VERIFY_TOKEN) {
    console.log("Webhook 验证成功");
    res.status(200).send(challenge);
  } else {
    res.sendStatus(403);
  }
});

// ====== 接收用户消息（核心逻辑） ======
app.post("/webhook", async (req, res) => {
  try {
    const entry = req.body.entry?.[0];
    const changes = entry?.changes?.[0];
    const value = changes?.value;
    const message = value?.messages?.[0];

    if (message && message.type === "text") {
      const from = message.from; // 用户的WhatsApp号码
      const text = message.text.body;

      console.log(`收到消息 [${from}]: ${text}`);

      // 如果该用户已经转人工，机器人不再自动回复，只记录
      if (humanHandoffUsers.has(from)) {
        console.log(`用户 ${from} 已转人工，跳过自动回复`);
        res.sendStatus(200);
        return;
      }

      const result = matchReply(text);

      if (result.type === "human") {
        humanHandoffUsers.add(from);
        await sendMessage(
          from,
          "好的，已为您转接人工客服，请稍等，客服会尽快与您联系。"
        );
        // 可选：通知人工客服有新的转接请求（需要HUMAN_AGENT_NUMBER配置）
        if (HUMAN_AGENT_NUMBER) {
          await sendMessage(
            HUMAN_AGENT_NUMBER,
            `🔔 用户 ${from} 请求人工服务，最新消息：「${text}」`
          );
        }
      } else {
        await sendMessage(from, result.text);
      }
    }

    res.sendStatus(200);
  } catch (err) {
    console.error("处理消息出错:", err);
    res.sendStatus(500);
  }
});

// 健康检查（部署平台用来确认服务是否存活）
app.get("/", (req, res) => {
  res.send("WhatsApp Bot is running ✅");
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`服务已启动，监听端口 ${PORT}`);
});
