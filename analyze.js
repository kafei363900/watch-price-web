const ANALYSIS_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    brand: { type: ['string', 'null'] },
    series: { type: ['string', 'null'] },
    model: { type: ['string', 'null'] },
    model_confidence: { type: ['number', 'null'] },
    model_evidence: { type: 'array', items: { type: 'string' } },
    product_title: { type: ['string', 'null'] },
    listed_price: { type: ['number', 'null'] },
    current_average_price: { type: ['number', 'null'] },
    thirty_day_high: { type: ['number', 'null'] },
    thirty_day_low: { type: ['number', 'null'] },
    thirty_day_change: { type: ['number', 'null'] },
    thirty_day_change_percent: { type: ['number', 'null'] },
    trend_summary: { type: 'string' },
    price_stage: { type: 'string' },
    buying_advice: { type: 'string' },
    approximate: { type: 'boolean' },
    price_points: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false,
        properties: { label: { type: 'string' }, price: { type: 'number' } },
        required: ['label', 'price']
      }
    },
    warnings: { type: 'array', items: { type: 'string' } }
  },
  required: ['brand','series','model','model_confidence','model_evidence','product_title','listed_price','current_average_price','thirty_day_high','thirty_day_low','thirty_day_change','thirty_day_change_percent','trend_summary','price_stage','buying_advice','approximate','price_points','warnings']
};

function isDataImage(value) {
  return typeof value === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(value);
}

module.exports = async function handler(request, response) {
  if (request.method !== 'POST') return response.status(405).json({ error: '仅支持 POST 请求。' });
  if (!process.env.OPENAI_API_KEY) return response.status(500).json({ error: '服务器尚未配置 OPENAI_API_KEY。' });

  try {
    const { productImage, priceImage } = request.body || {};
    if (!isDataImage(productImage) || !isDataImage(priceImage)) {
      return response.status(400).json({ error: '图片数据无效，请重新选择 PNG、JPG 或 WEBP 图片。' });
    }
    const bodyBytes = Buffer.byteLength(productImage) + Buffer.byteLength(priceImage);
    if (bodyBytes > 4.2 * 1024 * 1024) {
      return response.status(413).json({ error: '压缩后的图片仍然过大，请裁剪截图后再试。' });
    }

    const apiResponse = await fetch('https://api.openai.com/v1/responses', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-5-mini',
        input: [{
          role: 'user',
          content: [
            {
              type: 'input_text',
              text: '你是一名严谨的电商手表识别与价格分析助手。第一张图是商品详情截图，第二张图是近30天价格走势或成交记录截图。综合两图识别品牌、系列和最可能的具体型号；以表盘文字、外观结构、尺寸、功能标识和商品标题作为依据；读取页面售价、成交均价、30天最高和最低；从曲线中提取6到16个按时间排序的代表性节点；分析横盘、下跌、探底、反弹等阶段；判断当前价格位置并给出购买建议。看不清的数据不得编造；视觉估算必须将 approximate 设为 true，并在 warnings 说明。价格统一为人民币数字，型号置信度为0到1。'
            },
            { type: 'input_image', image_url: productImage, detail: 'high' },
            { type: 'input_image', image_url: priceImage, detail: 'high' }
          ]
        }],
        text: {
          format: {
            type: 'json_schema',
            name: 'watch_price_analysis',
            strict: true,
            schema: ANALYSIS_SCHEMA
          }
        }
      })
    });

    const payload = await apiResponse.json();
    if (!apiResponse.ok) {
      const detail = payload?.error?.message || `OpenAI API 返回 ${apiResponse.status}`;
      return response.status(apiResponse.status).json({ error: `分析失败：${detail}` });
    }

    const outputText = payload.output_text || payload.output?.flatMap((item) => item.content || []).find((item) => item.type === 'output_text')?.text;
    if (!outputText) return response.status(502).json({ error: '模型没有返回可解析的分析结果。' });

    return response.status(200).json(JSON.parse(outputText));
  } catch (error) {
    console.error(error);
    return response.status(500).json({ error: `服务器分析失败：${error?.message || '未知错误'}` });
  }
};
