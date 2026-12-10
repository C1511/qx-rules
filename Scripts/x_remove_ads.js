/*
 * X (Twitter) App/网页 时间线推广帖过滤
 * 只做一件事：解析 GraphQL 响应 JSON，删掉推广条目；不发请求、不存数据、不改其他字段。
 * 推广标记（多源核对）：entryId 以 promoted- 开头或含 promoted-tweet / promoted-trend；
 * itemContent 的 promotedMetadata（旧版）、promoted_metadata / promotion（新版 snake_case）。
 * 命中任一即删整条；解析失败原样放行，不阻断时间线。
 */
let body = $response.body;

if (!body) {
  $done({});
} else {
  try {
    const obj = JSON.parse(body);

    function isAd(item) {
      if (!item || typeof item !== "object") return false;
      if (typeof item.entryId === "string") {
        const id = item.entryId.toLowerCase();
        if (id.startsWith("promoted-") || id.includes("promoted-tweet") || id.includes("promoted-trend")) return true;
      }
      const ic = item.content?.itemContent || item.item?.itemContent;
      if (item.promotedMetadata || item.promoted_metadata || item.promotion) return true;
      if (ic && (ic.promotedMetadata || ic.promoted_metadata || ic.promotion)) return true;
      const trend = item.content?.item?.content?.trend;
      if (trend && (trend.promotedMetadata || trend.promoted_metadata || trend.promotion)) return true;
      return false;
    }

    function clean(data) {
      if (!data || typeof data !== "object") return;
      if (Array.isArray(data)) {
        for (let i = data.length - 1; i >= 0; i--) {
          if (isAd(data[i])) data.splice(i, 1);
          else clean(data[i]);
        }
      } else {
        for (const key in data) {
          if (Object.prototype.hasOwnProperty.call(data, key)) clean(data[key]);
        }
      }
    }

    clean(obj);
    $done({ body: JSON.stringify(obj) });
  } catch (e) {
    console.log("X去广告解析失败: " + e);
    $done({});
  }
}
