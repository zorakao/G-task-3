const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');
const {suspendCart,restoreCart}=require('./cart-fixture');

test('admin checks out, pays Land Bank WebATM and returns to a paid order', async ({page,request},testInfo) => {
  const baseUrl = 'http://localhost:3001';
  let health;
  try { health=await request.get(baseUrl,{timeout:10000}); }
  catch (err) { throw new Error(`既有 localhost:3001 無法連線；此測試不啟動伺服器。${err.message}`); }
  expect(health.status(),'既有網站必須已啟動').toBe(200);

  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{
    timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'
  }).formatToParts(new Date()).map(p=>[p.type,p.value]));
  const runId=`${parts.year}-${parts.month}-${parts.day}-${parts.hour}${parts.minute}${parts.second}`;
  const evidence=path.resolve(__dirname,'../test-results/ecpay',runId);
  fs.mkdirSync(evidence,{recursive:true});
  // Never submit anything to ECPay production, even if the running app is misconfigured.
  await page.route(/^https:\/\/(?:payment|pay)\.ecpay\.com\.tw\//,route=>route.abort('blockedbyclient'));

  await test.step('登入', async () => {
    await page.goto('/login');
    await page.getByLabel('電子郵件',{exact:true}).fill('admin@hexschool.com');
    await page.getByLabel('密碼',{exact:true}).fill('12345678');
  });
  const [loggedIn]=await Promise.all([
    page.waitForResponse(res=>res.url()===baseUrl+'/api/auth/login' && res.request().method()==='POST'),
    page.getByRole('button',{name:'登入',exact:true}).click()
  ]);
  expect(loggedIn.status()).toBe(200);
  await page.waitForURL(baseUrl+'/');
  // Login navigates immediately; read persisted auth, not an invalidated CDP response body.
  const token=await page.evaluate(()=>localStorage.getItem('flower_token'));
  expect(token).toEqual(expect.any(String));
  expect(token.length).toBeGreaterThan(0);
  const headers={Authorization:`Bearer ${token}`};
  const cartBefore=await request.get('/api/cart',{headers});
  expect(cartBefore.status()).toBe(200);
  const originalItems=(await cartBefore.json()).data.items;
  fs.writeFileSync(path.join(evidence,'cart-backup.json'),JSON.stringify(originalItems,null,2)+'\n');
  const suspended=await suspendCart(request,headers,originalItems);
  let testCartItemId,createdOrderId;
  try {

    const listed=await request.get('/api/products?limit=100');
    expect(listed.status()).toBe(200);
    const products=(await listed.json()).data.products;
    const product=products.find(p=>p.name==='紫色鬱金香盆栽' && p.stock>0) || products.find(p=>p.stock>0);
    expect(product,'需要至少一件有庫存商品').toBeTruthy();
    const expectedSubtotal=product.price, expectedShipping=60+200+250, expectedTotal=expectedSubtotal+expectedShipping;

    await test.step('商品加入購物車並填寫配送與收件資料', async () => {
      await page.goto(`/products/${product.id}`);
      await page.getByRole('heading',{name:product.name,exact:true}).waitFor();
      const [added]=await Promise.all([
        page.waitForResponse(res=>res.url()===baseUrl+'/api/cart' && res.request().method()==='POST'),
        page.getByRole('button',{name:'加入購物車',exact:true}).click()
      ]);
      expect(added.status()).toBe(200);
      const onlyTestCart=await request.get('/api/cart',{headers});
      const testItems=(await onlyTestCart.json()).data.items;
      testCartItemId=testItems.find(item=>item.product_id===product.id)?.id;
      expect(testItems).toHaveLength(1);
      expect(testItems[0]).toMatchObject({product_id:product.id,quantity:1});
      await page.goto('/cart');
      await expect(page.getByRole('heading',{name:product.name,exact:true})).toBeVisible();
      await page.getByRole('button',{name:'前往結帳',exact:true}).click();
      await expect(page).toHaveURL(baseUrl+'/checkout');
      await page.getByLabel('收件人姓名',{exact:true}).fill('E2E綠界配送測試');
      await page.getByLabel('電子郵件',{exact:true}).fill('admin@hexschool.com');
      await page.getByLabel('收件地址',{exact:true}).fill('測試超商門市 台北市信義區測試路1號');
      await page.getByRole('radio',{name:'超商取貨（NT$60，不適用滿額免運）',exact:true}).check();
      await page.getByRole('checkbox',{name:'偏遠地區（加收 NT$200）',exact:true}).check();
      await page.getByRole('checkbox',{name:'當日急件（加收 NT$250）',exact:true}).check();
      await expect(page.locator('.summary-total')).toContainText(expectedTotal.toLocaleString('en-US'));
    });

    const [created]=await Promise.all([
      page.waitForResponse(res=>res.url()===baseUrl+'/api/orders' && res.request().method()==='POST'),
      page.getByRole('button',{name:'建立訂單',exact:true}).click()
    ]);
    expect(created.status()).toBe(201);
    await page.waitForURL(/\/orders\/[^/?]+$/);
    const orderId=new URL(page.url()).pathname.split('/').pop();
    createdOrderId=orderId;
    const orderResponse=await request.get(`/api/orders/${orderId}`,{headers});
    expect(orderResponse.status()).toBe(200);
    const createdBody=await orderResponse.json();
    expect(createdBody).toMatchObject({error:null,data:{subtotal:expectedSubtotal,shipping_fee:expectedShipping,total_amount:expectedTotal,shipping_method:'convenience',is_remote:1,is_express:1,status:'pending'}});
    const order=createdBody.data;
    await expect(page).toHaveURL(baseUrl+'/orders/'+order.id);
    const [checkout,submitted]=await Promise.all([
      page.waitForResponse(res=>res.url()===`${baseUrl}/api/orders/${order.id}/ecpay/checkout-data`),
      page.waitForRequest(req=>req.url()==='https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5' && req.method()==='POST'),
      page.getByRole('button',{name:'前往綠界付款',exact:true}).click()
    ]);
    expect(checkout.status()).toBe(200);
    expect(new URL(submitted.url()).origin).toBe('https://payment-stage.ecpay.com.tw');
    expect(new URLSearchParams(submitted.postData()).get('TotalAmount')).toBe(String(expectedTotal));

    await test.step('綠界網路ATM與土地銀行實際模擬付款', async () => {
      await page.waitForURL('https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5');
      await page.getByRole('listitem',{name:'WebATM',exact:true}).click();
      await page.locator('select:visible').selectOption({label:'台灣土地銀行'});
      await page.screenshot({path:path.join(evidence,'01-cashier.jpg'),fullPage:true});
      await page.getByRole('link',{name:'前往付款',exact:true}).click();
      await page.getByRole('button',{name:'關閉',exact:true}).click();
      await page.waitForURL('https://pay-stage.ecpay.com.tw/MockMPPost/LandWebAtm');
      await expect(page.getByRole('textbox',{name:'RC',exact:true})).toHaveValue('0');
      await expect(page.getByRole('textbox',{name:'MSG',exact:true})).toHaveValue('交易成功');
      await expect(page.getByRole('textbox',{name:'CurAmt',exact:true})).toHaveValue(String(expectedTotal));
      await page.screenshot({path:path.join(evidence,'02-mock-webatm.jpg'),fullPage:true});
      await page.getByRole('button',{name:'Save',exact:true}).click();
      await expect(page.getByRole('heading',{name:'付款成功',exact:true})).toBeVisible();
      await page.screenshot({path:path.join(evidence,'02b-payment-success.jpg'),fullPage:true});
      const back=page.getByRole('link',{name:'返回商店',exact:true});
      await expect(back).toHaveAttribute('href',`${baseUrl}/orders/${order.id}?payment=return`);
      await back.click();
      await expect(page).toHaveURL(`${baseUrl}/orders/${order.id}?payment=return`);
    });

    await test.step('回站驗證已付款與持久化狀態並截圖', async () => {
      await expect.poll(async () => {
        const current=await request.get(`/api/orders/${order.id}`,{headers});
        expect(current.status()).toBe(200);
        const result=await current.json();
        const retry=page.getByRole('button',{name:'重新查詢付款結果',exact:true});
        if (result.data.status==='pending' && await retry.isVisible() && await retry.isEnabled()) await retry.click();
        return result.data.status;
      },{timeout:45000,intervals:[1000,2000,5000]}).toBe('paid');
      await expect(page.getByRole('heading',{name:'付款已完成',exact:true})).toBeVisible();
      await expect(page.locator('.status-badge')).toHaveText('已付款');
      await page.goto(`/orders/${order.id}`);
      await expect(page.getByRole('heading',{name:'付款已完成',exact:true})).toBeVisible();
      await expect(page.locator('.status-badge')).toHaveText('已付款');
      const paid=await request.get(`/api/orders/${order.id}`,{headers});
      expect(paid.status()).toBe(200);
      expect((await paid.json()).data).toMatchObject({status:'paid',subtotal:expectedSubtotal,shipping_fee:expectedShipping,total_amount:expectedTotal});
      const cart=await request.get('/api/cart',{headers});
      expect((await cart.json()).data.items).toEqual([]);
      const updated=await request.get(`/api/products/${product.id}`);
      expect((await updated.json()).data.stock).toBe(product.stock-1);
      const screenshot=path.join(evidence,'03-paid-order.jpg');
      await page.screenshot({path:screenshot,fullPage:true});
      await testInfo.attach('付款回站成功',{path:screenshot,contentType:'image/jpeg'});
      fs.writeFileSync(path.join(evidence,'result.json'),JSON.stringify({orderId:order.id,orderNo:order.order_no,status:'paid',subtotal:expectedSubtotal,shippingFee:expectedShipping,totalAmount:expectedTotal,productId:product.id,screenshot},null,2)+'\n');
      console.log(`PAID ${order.order_no}: ${expectedSubtotal} + ${expectedShipping} = ${expectedTotal}; ${screenshot}`);
    });
  } finally {
    // A failed pre-order run must not leave its item in the user's cart.
    // An existing order/payment is kept for inspection and is never retried or faked.
    try {
      if (!createdOrderId && testCartItemId) {
        const response=await request.delete(`/api/cart/${testCartItemId}`,{headers});
        expect([200,404]).toContain(response.status());
      }
    } finally {
      await restoreCart(request,headers,suspended);
      const restored=await request.get('/api/cart',{headers});
      expect(restored.status()).toBe(200);
      const restoredItems=(await restored.json()).data.items;
      expect(restoredItems).toHaveLength(suspended.length);
      for (const original of suspended) {
        expect(restoredItems.find(item=>item.product_id===original.product_id)?.quantity).toBe(original.quantity);
      }
      console.log(`Restored ${suspended.length} original cart lines; backup: ${path.join(evidence,'cart-backup.json')}`);
    }
  }
});
