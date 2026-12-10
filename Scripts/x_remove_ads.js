/*
 * X (Twitter) App/网页 时间线推广帖过滤 v2
 * 只做一件事：解析时间线响应 JSON，删掉推广条目；不发请求、不存数据、不改其他字段。
 * 覆盖三种响应形态：
 *  - GraphQL（x.com / api.x.com graphql）：entry.content.itemContent.promotedMetadata 等
 *  - REST v2（/2/timeline/home.json：“为你推荐”按 2026-11-17 公开实测记录走这条，
 *    GraphQL HomeTimeline 操作已下线；条目在 content.item.content，推文本体可能带 promoted_metadata）
 *  - 1.1 flow / trends 等：同款标记通用扫描
 * 推广标记：entryId 含 promoted-；或条目 content 子树里出现 promotedMetadata / promoted_metadata /
 * promotion / promotedContent / promoted=true / labels.promoted=true。解析失败原样放行，不阻断时间线。
 */
let body = $response.body;

if (!body) {
  $done({});
} else {
  try {
    const obj = JSON.parse(body);

    function hasAdMarker(node, depth) {
      if (!node || typeof node !== "object" || depth > 6) return false;
      if (Array.isArray(node)) {
        for (let i = 0; i < node.length; i++) {
          if (hasAdMarker(node[i], depth + 1)) return true;
        }
        return false;
      }
      for (const k in node) {
        if (!Object.prototype.hasOwnProperty.call(node, k)) continue;
        const lk = k.toLowerCase();
        if (lk === "promotedmetadata" || lk === "promoted_metadata" || lk === "promotion" || lk === "promotedcontent") return true;
        if (lk === "promoted" && node[k] === true) return true;
        if (lk === "labels" && node[k] && typeof node[k] === "object" && node[k].promoted === true) return true;
        if (lk === "quoted_status" || lk === "quoted_status_result" || lk === "retweeted_status" || lk === "retweeted_status_result") continue;
        if (hasAdMarker(node[k], depth + 1)) return true;
      }
      return false;
    }

    function isAd(item) {
      if (!item || typeof item !== "object") return false;
      if (typeof item.entryId === "string") {
        const id = item.entryId.toLowerCase();
        if (id.startsWith("promoted-") || id.includes("promoted-tweet") || id.includes("promoted-trend")) return true;
      }
      return hasAdMarker(item.content, 0) || hasAdMarker(item.item, 0);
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
