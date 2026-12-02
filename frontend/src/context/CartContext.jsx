import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { cartService } from '../services';
import { parseError } from '../services/api';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

const EMPTY = { items: [], subtotal: 0, total: 0, itemCount: 0, hasUnavailable: false };
const CartContext = createContext(null);
export const useCart = () => useContext(CartContext);

export function CartProvider({ children }) {
  const { user, isStudent } = useAuth();
  const toast = useToast();
  const [cart, setCart] = useState(EMPTY);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState(null); // food id currently being changed
  const [loadedFor, setLoadedFor] = useState(null); // id of the user whose cart has been fetched at least once

  const refresh = useCallback(async () => {
    if (!isStudent) return setCart(EMPTY);
    setLoading(true);
    try {
      setCart((await cartService.get()).cart);
    } catch {
      /* navbar badge simply stays at its last value */
    } finally {
      setLoading(false);
      setLoadedFor(user?._id || null);
    }
  }, [isStudent, user?._id]);

  // Cart lives in MongoDB: reload it whenever the logged-in student changes.
  useEffect(() => { refresh(); }, [refresh, user?._id]);

  const run = async (id, fn, successMsg) => {
    setBusyId(id);
    try {
      const d = await fn();
      setCart(d.cart);
      if (successMsg) toast.success(successMsg);
      return true;
    } catch (err) {
      toast.error(parseError(err).message);
      return false;
    } finally {
      setBusyId(null);
    }
  };

  // false until the first fetch finished, so pages never show a fake "empty cart" while loading
  const ready = !isStudent || loadedFor === user?._id;

  const value = {
    cart, loading, ready, busyId, refresh,
    add: (food, qty = 1) => run(food._id, () => cartService.add(food._id, qty), `${food.name} added to cart`),
    setQty: (id, qty) => run(id, () => cartService.setQty(id, qty)),
    remove: (id) => run(id, () => cartService.remove(id), 'Item removed'),
    clear: () => run('all', () => cartService.clear(), 'Cart cleared'),
  };
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
