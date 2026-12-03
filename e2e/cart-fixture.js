// Work through the existing site's APIs; never touch its SQLite directly.
async function suspendCart(request,headers,items) {
  const removed=[];
  try {
    for (const item of items) {
      const response=await request.delete(`/api/cart/${item.id}`,{headers});
      if (response.status()!==200) throw new Error(`Cannot temporarily remove cart item ${item.id}`);
      removed.push(item);
    }
  } catch (err) {
    await restoreCart(request,headers,removed);
    throw err;
  }
  return removed;
}

async function restoreCart(request,headers,items) {
  const failures=[];
  for (const item of items) {
    try {
      const response=await request.post('/api/cart',{headers,data:{productId:item.product_id,quantity:item.quantity}});
      if (response.status()!==200) failures.push(item.product_id);
    } catch (_) { failures.push(item.product_id); }
  }
  if (failures.length) throw new Error(`Cart restore failed for ${failures.join(', ')}; use cart-backup.json to recover`);
}

module.exports={suspendCart,restoreCart};
