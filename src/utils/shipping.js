// One pure pricing module for Node.js and the browser; no database or DOM dependency.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Shipping = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  function calculateShipping({ subtotal, shippingMethod = 'home', isRemote = false, isExpress = false } = {}) {
    if (!Number.isSafeInteger(subtotal) || subtotal < 0) {
      throw new TypeError('商品小計須為非負安全整數');
    }
    if (!['home', 'convenience'].includes(shippingMethod)) {
      throw new TypeError('配送方式須為 home 或 convenience');
    }
    if (typeof isRemote !== 'boolean' || typeof isExpress !== 'boolean') {
      throw new TypeError('偏遠地區與當日急件須為 boolean');
    }

    const baseFee = shippingMethod === 'home' && subtotal < 1500 ? 120 : 0;
    const pickupFee = shippingMethod === 'convenience' ? 60 : 0;
    const remoteFee = isRemote ? 200 : 0;
    const expressFee = isExpress ? 250 : 0;
    const shippingFee = baseFee + pickupFee + remoteFee + expressFee;
    const totalAmount = subtotal + shippingFee;
    if (!Number.isSafeInteger(totalAmount)) throw new TypeError('訂單總額超出安全整數範圍');
    return { subtotal, shippingMethod, isRemote, isExpress, baseFee, pickupFee, remoteFee, expressFee, shippingFee, totalAmount };
  }

  return { calculateShipping };
});
