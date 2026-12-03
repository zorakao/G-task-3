const { app, request, registerUser, getAdminToken } = require('./setup');
const db = require('../src/database');

describe('Shipping order integration', () => {
  let token, adminToken, userId;
  const productId = 'shipping-test-product';
  const recipient = {recipientName:'運費測試',recipientEmail:'shipping@example.com',recipientAddress:'測試路1號'};

  beforeAll(async () => {
    const account = await registerUser();
    token = account.token; userId = account.user.id;
    adminToken = await getAdminToken();
  });
  beforeEach(() => {
    db.exec('SAVEPOINT shipping_case');
    db.prepare('INSERT INTO products (id,name,price,stock) VALUES (?,?,?,?)').run(productId,'運費測試花束',1499,5);
  });
  afterEach(() => { db.exec('ROLLBACK TO shipping_case; RELEASE shipping_case'); });

  async function addItem() {
    const res = await request(app).post('/api/cart').set('Authorization',`Bearer ${token}`).send({productId,quantity:1});
    expect(res.status).toBe(200);
  }

  it.each([
    [1499, {}, 120], [1500, {}, 0], [1500, {shippingMethod:'convenience'}, 60],
    [1499, {isRemote:true}, 320], [1499, {isExpress:true}, 370],
    [1499, {isRemote:true,isExpress:true}, 570],
    [1500, {isRemote:true,isExpress:true}, 450],
    [1500, {shippingMethod:'convenience',isRemote:true,isExpress:true}, 510]
  ])('persists price %i with %j and fee %i', async (price, options, fee) => {
    db.prepare('UPDATE products SET price=? WHERE id=?').run(price,productId);
    await addItem();
    const res = await request(app).post('/api/orders').set('Authorization',`Bearer ${token}`)
      .send({...recipient,...options,subtotal:1,shipping_fee:0,total_amount:1});
    expect(res.status).toBe(201);
    expect(res.body.error).toBeNull();
    const expected = {subtotal:price,shipping_fee:fee,total_amount:price+fee,shipping_method:options.shippingMethod || 'home',is_remote:Number(!!options.isRemote),is_express:Number(!!options.isExpress)};
    expect(res.body.data).toMatchObject(expected);
    const id = res.body.data.id;
    for (const url of [`/api/orders/${id}`,`/api/admin/orders/${id}`]) {
      const detail = await request(app).get(url).set('Authorization',`Bearer ${url.includes('/admin/') ? adminToken : token}`);
      expect(detail.status).toBe(200); expect(detail.body.data).toMatchObject(expected);
    }
    const list = await request(app).get('/api/orders').set('Authorization',`Bearer ${token}`);
    expect(list.body.data.orders.find(order => order.id === id)).toMatchObject(expected);
    const payment = await request(app).post(`/api/orders/${id}/ecpay/checkout-data`).set('Authorization',`Bearer ${token}`);
    expect(payment.status).toBe(200);
    expect(payment.body.data.fields.TotalAmount).toBe(String(price+fee));
    expect(db.prepare('SELECT stock FROM products WHERE id=?').get(productId).stock).toBe(4);
    expect(db.prepare('SELECT COUNT(*) AS n FROM cart_items WHERE user_id=?').get(userId).n).toBe(0);
  });

  it.each([{shippingMethod:'invalid'},{isRemote:'false'},{isExpress:1},{shippingMethod:null}])('rejects invalid options without mutations: %j', async options => {
    await addItem();
    const before = db.prepare('SELECT COUNT(*) AS n FROM orders WHERE user_id=?').get(userId).n;
    const res = await request(app).post('/api/orders').set('Authorization',`Bearer ${token}`).send({...recipient,...options});
    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({data:null,error:'VALIDATION_ERROR'});
    expect(db.prepare('SELECT COUNT(*) AS n FROM orders WHERE user_id=?').get(userId).n).toBe(before);
    expect(db.prepare('SELECT stock FROM products WHERE id=?').get(productId).stock).toBe(5);
    expect(db.prepare('SELECT COUNT(*) AS n FROM cart_items WHERE user_id=?').get(userId).n).toBe(1);
  });

  it('rolls back the whole order if item insertion fails', async () => {
    await addItem();
    db.exec("CREATE TEMP TRIGGER shipping_failure BEFORE INSERT ON order_items BEGIN SELECT RAISE(ABORT, 'shipping rollback test'); END");
    const before = db.prepare('SELECT COUNT(*) AS n FROM orders WHERE user_id=?').get(userId).n;
    const log = vi.spyOn(console,'error').mockImplementation(() => {});
    try {
      const res = await request(app).post('/api/orders').set('Authorization',`Bearer ${token}`).send(recipient);
      expect(res.status).toBe(500);
    } finally { log.mockRestore(); }
    expect(db.prepare('SELECT COUNT(*) AS n FROM orders WHERE user_id=?').get(userId).n).toBe(before);
    expect(db.prepare('SELECT stock FROM products WHERE id=?').get(productId).stock).toBe(5);
    expect(db.prepare('SELECT COUNT(*) AS n FROM cart_items WHERE user_id=?').get(userId).n).toBe(1);
  });
});
