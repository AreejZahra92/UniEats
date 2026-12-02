import api from './api';

const data = (p) => p.then((r) => r.data.data);

export const authService = {
  register: (body) => data(api.post('/auth/register', body)),
  login: (body) => data(api.post('/auth/login', body)),
  logout: () => data(api.post('/auth/logout')),
  me: () => data(api.get('/auth/me')),
  updateProfile: (body) => data(api.patch('/auth/me', body)),
  changePassword: (body) => data(api.patch('/auth/me/password', body)),
};

export const menuService = {
  categories: () => data(api.get('/categories')),
  foods: (params) => data(api.get('/foods', { params })),
  food: (id) => data(api.get(`/foods/${id}`)),
  popular: (limit = 8) => data(api.get('/foods/popular', { params: { limit } })),
  publicSettings: () => data(api.get('/settings/public')),
};

export const cartService = {
  get: () => data(api.get('/cart')),
  add: (foodItemId, quantity = 1) => data(api.post('/cart/items', { foodItemId, quantity })),
  setQty: (foodItemId, quantity) => data(api.patch(`/cart/items/${foodItemId}`, { quantity })),
  remove: (foodItemId) => data(api.delete(`/cart/items/${foodItemId}`)),
  clear: () => data(api.delete('/cart')),
};
