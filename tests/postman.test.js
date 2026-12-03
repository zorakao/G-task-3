const vm = require('vm');
const {buildCollection,requests} = require('../scripts/generate-postman');
const spec = require('../openapi.json');

describe('Postman Collection', () => {
  let collection, items;
  beforeAll(async () => { collection=await buildCollection(spec); items=requests(collection.item); });
  const route = item => '/' + item.request.url.path.join('/').replace(/:([^/]+)/g,'{$1}');
  it('covers all OpenAPI operations with variable URLs and no saved credentials', () => {
    const expected=Object.entries(spec.paths).flatMap(([path,ops])=>Object.keys(ops).filter(method=>['get','post','put','patch','delete','head','options','trace'].includes(method)).map(method=>`${method.toUpperCase()} ${path}`));
    expect(items.map(i=>`${i.request.method} ${route(i)}`).sort()).toEqual(expected.sort());
    expect(JSON.parse(JSON.stringify(collection)).info.schema).toContain('/v2.1.0/');
    expect(collection.variable).toEqual(expect.arrayContaining([{key:'baseUrl',value:'http://localhost:3001',type:'string'},{key:'token',value:'',type:'string'},{key:'sessionId',value:'',type:'string'}]));
    for (const item of items) {
      expect(item.request.url.raw.startsWith('{{baseUrl}}/')).toBe(true);
      const operation=spec.paths[route(item)][item.request.method.toLowerCase()];
      if (operation.security?.some(s=>s.bearerAuth) && !route(item).startsWith('/api/cart')) {
        expect(item.request.auth).toMatchObject({type:'bearer',bearer:[{key:'token',value:'{{token}}',type:'string'}]});
      }
    }
  });
  it('stores JWT only after successful login and clears it after failure', () => {
    const login=items.find(i=>i.request.method==='POST' && route(i)==='/api/auth/login');
    const code=login.event.find(e=>e.listen==='test').script.exec.join('\n');
    const set=vi.fn(),unset=vi.fn();
    const pm={response:{code:200,json:()=>({data:{token:'test-jwt'},error:null})},collectionVariables:{set,unset}};
    vm.runInNewContext(code,{pm}); expect(set).toHaveBeenCalledWith('token','test-jwt');
    pm.response.code=401; vm.runInNewContext(code,{pm}); expect(unset).toHaveBeenCalledWith('token');
  });
  it('supports both JWT and session carts without sending an empty bearer', () => {
    const cart=items.find(i=>i.request.method==='GET' && route(i)==='/api/cart');
    expect(cart.request.header).toContainEqual({key:'X-Session-Id',value:'{{sessionId}}',type:'text'});
    const code=cart.event.find(e=>e.listen==='prerequest').script.exec.join('\n');
    const upsert=vi.fn(),remove=vi.fn();
    for (const token of ['', 'jwt']) {
      vm.runInNewContext(code,{pm:{collectionVariables:{get:()=>token},request:{headers:{upsert,remove}}}});
    }
    expect(remove).toHaveBeenCalledWith('Authorization');
    expect(upsert).toHaveBeenCalledWith({key:'Authorization',value:'Bearer jwt'});
  });
  it('generates stable JSON for reviewable commits', async () => {
    expect(await buildCollection(spec)).toEqual(collection);
  });
});
