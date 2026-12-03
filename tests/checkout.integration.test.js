const { app, request } = require('./setup');
const db = require('../src/database');
const { randomUUID } = require('crypto');

describe('Checkout integration with isolated SQLite', () => {
  let products;
  const recipient = {recipientName:'整合測試收件人',recipientEmail:'checkout@example.com',recipientAddress:'測試門市 台北市測試路1號'};

  function envelope(res, status) {
    expect(res.status).toBe(status);
    expect(Object.keys(res.body).sort()).toEqual(['data','error','message']);
    expect(typeof res.body.message).toBe('string');
    if (status < 400) expect(res.body.error).toBeNull();
    else { expect(res.body.data).toBeNull(); expect(typeof res.body.error).toBe('string'); }
  }

  beforeEach(() => {
    db.exec('SAVEPOINT checkout_case');
    products = [{id:randomUUID(),name:'整合測試花束A',price:750,stock:7}, {id:randomUUID(),name:'整合測試花束B',price:980,stock:4}];
    for (const p of products) db.prepare('INSERT INTO products (id,name,price,stock) VALUES (@id,@name,@price,@stock)').run(p);
  });
  afterEach(() => { db.exec('ROLLBACK TO checkout_case; RELEASE checkout_case'); });

  async function prepareCart() {
    expect(db.name).toBe(':memory:');
    const account = {email:`checkout-${randomUUID()}@example.com`,password:'test-password-123',name:'Checkout Test'};
    const registered = await request(app).post('/api/auth/register').send(account);
    envelope(registered,201);
    const login = await request(app).post('/api/auth/login').send({email:account.email,password:account.password});
    envelope(login,200);
    expect(login.body.data.token).toEqual(expect.any(String));
    const token = login.body.data.token, userId = login.body.data.user.id;
    const listed = await request(app).get('/api/products?limit=100');
    envelope(listed,200);
    for (let index=0;index<products.length;index++) {
      const product = listed.body.data.products.find(p => p.id===products[index].id);
      expect(product).toMatchObject(products[index]);
      const added = await request(app).post('/api/cart').set('Authorization',`Bearer ${token}`)
        .send({productId:product.id,quantity:index===0 ? 2 : 1});
      envelope(added,200);
    }
    return {token,userId};
  }

  function snapshot(userId) {
    return {
      orders:db.prepare('SELECT * FROM orders WHERE user_id=? ORDER BY id').all(userId),
      items:db.prepare('SELECT * FROM order_items ORDER BY id').all(),
      cart:db.prepare('SELECT * FROM cart_items WHERE user_id=? ORDER BY id').all(userId),
      stocks:products.map(p=>db.prepare('SELECT stock FROM products WHERE id=?').get(p.id).stock)
    };
  }

  it('logs in, retrieves products, checks out and commits all order effects', async () => {
    const {token,userId} = await prepareCart();
    const created = await request(app).post('/api/orders').set('Authorization',`Bearer ${token}`)
      .send({...recipient,shippingMethod:'convenience',isRemote:true,isExpress:true,total_amount:1,shipping_fee:0});
    envelope(created,201);
    expect(created.body.data).toMatchObject({subtotal:2480,shipping_fee:510,total_amount:2990,shipping_method:'convenience',is_remote:1,is_express:1,status:'pending'});
    const orderId = created.body.data.id;
    const order = db.prepare('SELECT * FROM orders WHERE id=?').get(orderId);
    expect(order).toMatchObject({user_id:userId,recipient_name:recipient.recipientName,recipient_email:recipient.recipientEmail,recipient_address:recipient.recipientAddress,subtotal:2480,shipping_fee:510,total_amount:2990,status:'pending'});
    expect(order.order_no).toBe(created.body.data.order_no);
    const items = db.prepare('SELECT * FROM order_items WHERE order_id=? ORDER BY product_price').all(orderId);
    expect(items).toHaveLength(2);
    for (let index=0;index<products.length;index++) {
      expect(items[index]).toMatchObject({order_id:orderId,product_id:products[index].id,product_name:products[index].name,product_price:products[index].price,quantity:index===0 ? 2 : 1});
    }
    expect(snapshot(userId).stocks).toEqual([5,3]);
    expect(snapshot(userId).cart).toEqual([]);
    const cart = await request(app).get('/api/cart').set('Authorization',`Bearer ${token}`);
    envelope(cart,200); expect(cart.body.data.items).toEqual([]);
    const detail = await request(app).get(`/api/orders/${orderId}`).set('Authorization',`Bearer ${token}`);
    envelope(detail,200); expect(detail.body.data).toMatchObject({subtotal:2480,shipping_fee:510,total_amount:2990});
    const payment = await request(app).post(`/api/orders/${orderId}/ecpay/checkout-data`).set('Authorization',`Bearer ${token}`);
    envelope(payment,200); expect(payment.body.data.fields.TotalAmount).toBe('2990');
  });

  it.each([
    ['invalid delivery', {shippingMethod:'invalid'}, 'VALIDATION_ERROR'],
    ['missing recipient', {recipientAddress:''}, 'VALIDATION_ERROR'],
    ['invalid boolean', {isRemote:'false'}, 'VALIDATION_ERROR']
  ])('rejects %s without any partial writes', async (_, overrides, error) => {
    const {token,userId} = await prepareCart(); const before = snapshot(userId);
    const response = await request(app).post('/api/orders').set('Authorization',`Bearer ${token}`).send({...recipient,...overrides});
    envelope(response,400); expect(response.body.error).toBe(error);
    expect(snapshot(userId)).toEqual(before);
  });

  it('preserves the cart and stock when inventory becomes insufficient', async () => {
    const {token,userId} = await prepareCart();
    db.prepare('UPDATE products SET stock=1 WHERE id=?').run(products[0].id);
    const before = snapshot(userId);
    const response = await request(app).post('/api/orders').set('Authorization',`Bearer ${token}`).send(recipient);
    envelope(response,400); expect(response.body.error).toBe('STOCK_INSUFFICIENT');
    expect(snapshot(userId)).toEqual(before);
  });

  it.each(['second item','cart deletion'])('rolls back orders, items and stock after a failure at %s', async stage => {
    const {token,userId} = await prepareCart(); const before = snapshot(userId);
    const trigger = stage==='second item'
      ? `BEFORE INSERT ON order_items WHEN NEW.product_id='${products[1].id}'`
      : `BEFORE DELETE ON cart_items WHEN OLD.user_id='${userId}'`;
    db.exec(`CREATE TEMP TRIGGER checkout_failure ${trigger} BEGIN SELECT RAISE(ABORT,'injected checkout failure'); END`);
    const log = vi.spyOn(console,'error').mockImplementation(()=>{});
    try {
      const response = await request(app).post('/api/orders').set('Authorization',`Bearer ${token}`).send(recipient);
      envelope(response,500);
      expect(snapshot(userId)).toEqual(before);
    } finally { log.mockRestore(); }
  });
});
