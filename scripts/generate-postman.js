const fs = require('fs');
const path = require('path');
const converter = require('openapi-to-postmanv2');

function requests(items) {
  return (items || []).flatMap(item => item.request ? [item] : requests(item.item));
}

function event(listen, lines) {
  return {listen,script:{type:'text/javascript',exec:lines}};
}

async function buildCollection(spec) {
  const converted = await new Promise((resolve,reject) => {
    converter.convert({type:'json',data:spec}, {
      folderStrategy:'Tags',schemaFaker:false,includeAuthInfoInExample:false
    }, (err,result) => err ? reject(err) : resolve(result));
  });
  if (!converted.result) throw new Error(converted.reason || 'OpenAPI conversion failed');
  const collection = converted.output.find(output=>output.type==='collection').data;
  delete collection.info._postman_id;
  collection.info.name = 'Flower Shop API';
  collection.auth = {type:'bearer',bearer:[{key:'token',value:'{{token}}',type:'string'}]};
  collection.variable = [
    {key:'baseUrl',value:'http://localhost:3001',type:'string'},
    {key:'token',value:'',type:'string'},
    {key:'sessionId',value:'',type:'string'},
    {key:'productId',value:'',type:'string'},
    {key:'cartItemId',value:'',type:'string'},
    {key:'orderId',value:'',type:'string'}
  ];
  collection.event = [event('prerequest',[
    "if (!pm.collectionVariables.get('sessionId')) {",
    "  pm.collectionVariables.set('sessionId', pm.variables.replaceIn('{{$guid}}'));",
    '}'
  ])];
  for (const item of requests(collection.item)) {
    delete item.id;
    const req = item.request;
    const route = '/' + req.url.path.join('/').replace(/:([^/]+)/g,'{$1}');
    const operation = spec.paths[route]?.[req.method.toLowerCase()];
    if (!operation) throw new Error(`No OpenAPI operation for ${req.method} ${route}`);
    req.url.host = ['{{baseUrl}}'];
    const query = (req.url.query||[]).filter(q=>!q.disabled).map(q=>`${q.key}=${q.value}`).join('&');
    req.url.raw = '{{baseUrl}}/' + req.url.path.join('/') + (query ? '?' + query : '');
    req.header = (req.header||[]).filter(header=>!['authorization','x-session-id'].includes(header.key.toLowerCase()));
    const security = operation.security ?? spec.security ?? [];
    const bearer = security.some(option=>Object.hasOwn(option,'bearerAuth'));
    req.auth = bearer ? {type:'bearer',bearer:[{key:'token',value:'{{token}}',type:'string'}]} : {type:'noauth'};
    item.event = [];
    item.response = []; // Avoid random generated response examples in committed artifacts.
    if (route.startsWith('/api/cart')) {
      req.auth = {type:'noauth'}; // JWT if present, otherwise guest session; never send an empty Bearer.
      req.header.push({key:'X-Session-Id',value:'{{sessionId}}',type:'text'});
      item.event.push(event('prerequest',[
        "const token = pm.collectionVariables.get('token');",
        "if (token) pm.request.headers.upsert({key:'Authorization',value:'Bearer ' + token});",
        "else pm.request.headers.remove('Authorization');"
      ]));
    }
    if (req.method==='POST' && route==='/api/auth/login') {
      req.body = {mode:'raw',raw:JSON.stringify({email:'admin@hexschool.com',password:'12345678'},null,2),options:{raw:{language:'json'}}};
      item.event.push(event('test',[
        'if (pm.response.code === 200) {',
        '  const result = pm.response.json();',
        "  if (!result.error && result.data && result.data.token) pm.collectionVariables.set('token', result.data.token);",
        '} else {',
        "  pm.collectionVariables.unset('token');",
        '}'
      ]));
    }
    if (req.method==='POST' && route==='/api/cart') {
      req.body = {mode:'raw',raw:JSON.stringify({productId:'{{productId}}',quantity:1},null,2),options:{raw:{language:'json'}}};
    }
    if (req.method==='POST' && route==='/api/orders') {
      req.body = {mode:'raw',raw:JSON.stringify({recipientName:'Postman測試收件人',recipientEmail:'recipient@example.com',recipientAddress:'測試路1號',shippingMethod:'home',isRemote:false,isExpress:false},null,2),options:{raw:{language:'json'}}};
      item.event.push(event('test',[
        'if (pm.response.code === 201) {',
        "  pm.collectionVariables.set('orderId', pm.response.json().data.id);",
        '}'
      ]));
    }
    if (req.method==='GET' && route==='/api/products') {
      item.event.push(event('test',[
        'if (pm.response.code === 200) {',
        '  const products = pm.response.json().data.products;',
        '  const product = products.find(item => item.stock > 0);',
        "  if (product) pm.collectionVariables.set('productId', product.id);",
        '}'
      ]));
    }
    if (req.method==='GET' && route==='/api/cart') {
      item.event.push(event('test',[
        'if (pm.response.code === 200) {',
        '  const item = pm.response.json().data.items[0];',
        "  if (item) pm.collectionVariables.set('cartItemId', item.id);",
        '}'
      ]));
    }
    for (const variable of req.url.variable || []) {
      if (route.includes('/orders/')) variable.value = '{{orderId}}';
      else if (route.startsWith('/api/cart/')) variable.value = '{{cartItemId}}';
      else if (route.includes('/products/')) variable.value = '{{productId}}';
    }
  }
  function stripFolderIds(items) { for (const item of items||[]) { delete item.id; stripFolderIds(item.item); } }
  stripFolderIds(collection.item);
  const folderOrder=['Auth','Products','Cart','Orders','Admin Products','Admin Orders'];
  collection.item.sort((a,b)=>(folderOrder.indexOf(a.name)<0 ? 99 : folderOrder.indexOf(a.name))-(folderOrder.indexOf(b.name)<0 ? 99 : folderOrder.indexOf(b.name)));
  const expected = Object.values(spec.paths).reduce((n,path)=>n+Object.keys(path).filter(key=>['get','post','put','patch','delete','head','options','trace'].includes(key)).length,0);
  if (requests(collection.item).length !== expected) throw new Error('Collection is missing OpenAPI operations');
  return collection;
}

if (require.main===module) {
  const root = path.resolve(__dirname,'..');
  buildCollection(JSON.parse(fs.readFileSync(path.join(root,'openapi.json'),'utf8'))).then(collection=>{
    const output = path.join(root,'postman/flower-shop.postman_collection.json');
    fs.mkdirSync(path.dirname(output),{recursive:true});
    fs.writeFileSync(output,JSON.stringify(collection,null,2)+'\n');
    console.log(`Postman Collection generated: ${requests(collection.item).length} requests; ${output}`);
  }).catch(err=>{ console.error(err.message); process.exitCode=1; });
}

module.exports = {buildCollection,requests};
