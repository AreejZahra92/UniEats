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

export const orderService = {
  slots: () => data(api.get('/orders/pickup-slots')),
  create: (body) => data(api.post('/orders', body)),
  mine: (params) => data(api.get('/orders/my', { params })),
  get: (id) => data(api.get(`/orders/${id}`)),
  cancel: (id) => data(api.patch(`/orders/${id}/cancel`)),
};

export const staffService = {
  orders: (params) => data(api.get('/orders', { params })),
  summary: () => data(api.get('/orders/summary')),
  setStatus: (id, status, note) => data(api.patch(`/orders/${id}/status`, { status, ...(note && { note }) })),
  foods: (params) => data(api.get('/foods', { params: { limit: 100, ...params } })),
  createFood: (body) => data(api.post('/foods', body)),
  updateFood: (id, body) => data(api.patch(`/foods/${id}`, body)),
  setAvailability: (id, isAvailable) => data(api.patch(`/foods/${id}/availability`, { isAvailable })),
  deleteFood: (id) => data(api.delete(`/foods/${id}`)),
  removeUploadedImage: (publicId) => data(api.delete('/uploads/food-image', { data: { publicId } })),
  uploadImage: (file) => {
    const fd = new FormData();
    fd.append('image', file);
    return data(api.post('/uploads/food-image', fd, { timeout: 60000 }));
  },
};

export const adminService = {
  stats: () => data(api.get('/admin/stats')),
  users: (params) => data(api.get('/admin/users', { params })),
  createStaff: (body) => data(api.post('/admin/staff', body)),
  updateUser: (id, body) => data(api.patch(`/admin/users/${id}`, body)),
  resetPassword: (id, newPassword) => data(api.patch(`/admin/users/${id}/reset-password`, { newPassword })),
  deleteUser: (id) => data(api.delete(`/admin/users/${id}`)),
  settings: () => data(api.get('/admin/settings')),
  saveSettings: (body) => data(api.patch('/admin/settings', body)),
  categories: () => data(api.get('/categories', { params: { all: true } })),
  createCategory: (body) => data(api.post('/categories', body)),
  updateCategory: (id, body) => data(api.patch(`/categories/${id}`, body)),
  deleteCategory: (id) => data(api.delete(`/categories/${id}`)),
};
