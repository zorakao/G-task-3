const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const Database = require('better-sqlite3');

it('migrates legacy orders without changing their totals and is safe to rerun', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'shipping-migration-'));
  try {
    fs.mkdirSync(path.join(dir,'src'));
    fs.copyFileSync(path.join(__dirname,'../src/database.js'),path.join(dir,'src/database.js'));
    fs.symlinkSync(path.join(__dirname,'../node_modules'),path.join(dir,'node_modules'),'dir');
    const file = path.join(dir,'legacy-test.sqlite');
    const db = new Database(file);
    db.exec(`CREATE TABLE orders (id TEXT PRIMARY KEY,order_no TEXT,user_id TEXT,
      recipient_name TEXT,recipient_email TEXT,recipient_address TEXT,total_amount INTEGER,
      status TEXT,created_at TEXT);
      INSERT INTO orders VALUES ('legacy','OLD','old-user','Test','old@example.com','Road',980,'paid','2026-11-17');`);
    db.close();
    const run = () => JSON.parse(execFileSync(process.execPath,['-e',
      "const db=require('./src/database'); console.log(JSON.stringify(db.prepare(\"SELECT * FROM orders WHERE id='legacy'\").get())); db.close();"
    ],{cwd:dir,env:{...process.env,NODE_ENV:'test',TEST_DATABASE_PATH:file},encoding:'utf8'}));
    expect(run()).toMatchObject({subtotal:980,shipping_fee:0,total_amount:980,status:'paid',shipping_method:'home',is_remote:0,is_express:0});
    const updated = new Database(file);
    updated.prepare("UPDATE orders SET subtotal=750,shipping_fee=570,total_amount=1320,is_remote=1,is_express=1 WHERE id='legacy'").run();
    updated.close();
    expect(run()).toMatchObject({subtotal:750,shipping_fee:570,total_amount:1320,status:'paid',is_remote:1,is_express:1});
  } finally { fs.rmSync(dir,{recursive:true,force:true}); }
});
