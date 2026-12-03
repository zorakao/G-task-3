const {suspendCart,restoreCart}=require('../e2e/cart-fixture');
const items=[{id:'line-a',product_id:'a',quantity:2},{id:'line-b',product_id:'b',quantity:1}];
const ok=()=>({status:()=>200});

it('suspends and restores only the original product quantities', async () => {
  const request={delete:vi.fn().mockResolvedValue(ok()),post:vi.fn().mockResolvedValue(ok())};
  const saved=await suspendCart(request,{},items);
  expect(saved).toEqual(items);
  await restoreCart(request,{},saved);
  expect(request.post.mock.calls.map(call=>call[1].data)).toEqual([{productId:'a',quantity:2},{productId:'b',quantity:1}]);
});

it('restores already removed lines if suspending a later line fails', async () => {
  const request={delete:vi.fn().mockResolvedValueOnce(ok()).mockResolvedValueOnce({status:()=>500}),post:vi.fn().mockResolvedValue(ok())};
  await expect(suspendCart(request,{},items)).rejects.toThrow('Cannot temporarily remove');
  expect(request.post).toHaveBeenCalledTimes(1);
  expect(request.post.mock.calls[0][1].data).toEqual({productId:'a',quantity:2});
});

it('attempts remaining restores and reports failed products for recovery', async () => {
  const request={post:vi.fn().mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce(ok())};
  await expect(restoreCart(request,{},items)).rejects.toThrow('Cart restore failed for a');
  expect(request.post).toHaveBeenCalledTimes(2);
});
