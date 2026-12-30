// IconMemo.js - A bounded memory for composed icons, so a repeated result reuses the icon already built.
// Rules: Pure memo helper over an object the caller owns: no QML types, no logging, no I/O.
.pragma library

// Remember one value under its key, dropping the oldest remembered keys once the limit is passed, so the memory stays bounded.
// request.memo, request.order: the memory and its key order; request.key, request.value: what to remember; request.limit: the most keys kept.

function rememberBounded(request) {
    const { memo, order, key, value, limit } = request;
    if (!Object.prototype.hasOwnProperty.call(memo, key)) {
        order.push(key);
        while (order.length > limit) delete memo[order.shift()];
    }
    memo[key] = value;
    return memo;
}
