const { calculateShipping } = require('../src/utils/shipping');

describe('Shipping', () => {
  it.each([
    ['宅配基本運費', {subtotal:1000}, 120, 1120],
    ['超商取貨費用', {subtotal:1000,shippingMethod:'convenience'}, 60, 1060],
    ['小計1499尚未免運', {subtotal:1499}, 120, 1619],
    ['小計1500免宅配基本費', {subtotal:1500}, 0, 1500],
    ['超過門檻仍免基本費', {subtotal:1680}, 0, 1680],
    ['偏遠地區附加費', {subtotal:1000,isRemote:true}, 320, 1320],
    ['當日急件附加費', {subtotal:1000,isExpress:true}, 370, 1370],
    ['多項附加費同時成立', {subtotal:1000,isRemote:true,isExpress:true}, 570, 1570],
    ['滿額免基本費仍收全部附加費', {subtotal:1500,isRemote:true,isExpress:true}, 450, 1950],
    ['超商滿額仍收取貨費', {subtotal:1500,shippingMethod:'convenience'}, 60, 1560],
    ['超商滿額加全部附加費', {subtotal:1500,shippingMethod:'convenience',isRemote:true,isExpress:true}, 510, 2010],
    ['零小計不視為滿額', {subtotal:0}, 120, 120]
  ])('%s', (_, input, shippingFee, totalAmount) => {
    const result = calculateShipping(input);
    expect(result.shippingFee).toBe(shippingFee);
    expect(result.totalAmount).toBe(totalAmount);
    expect(result.baseFee + result.pickupFee + result.remoteFee + result.expressFee).toBe(shippingFee);
  });

  it.each([
    {}, {subtotal:-1}, {subtotal:1.5}, {subtotal:'1500'}, {subtotal:NaN},
    {subtotal:Infinity}, {subtotal:100,shippingMethod:'unknown'},
    {subtotal:100,shippingMethod:null}, {subtotal:100,isRemote:'false'},
    {subtotal:100,isExpress:1}, {subtotal:100,isExpress:null},
    {subtotal:Number.MAX_SAFE_INTEGER,isRemote:true}
  ])('rejects invalid input %j', input => {
    expect(() => calculateShipping(input)).toThrow(TypeError);
  });
});
