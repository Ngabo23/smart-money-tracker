import client from './client';
import { Category } from '../types';

export interface CategoryPayload {
  name: string;
  type: string;
  color: string;
  icon?: string;
}

export const getCategories = () =>
  client.get<{ categories: Category[] }>('/categories');

export const createCategory = (payload: CategoryPayload) =>
  client.post<{ category: Category }>('/categories', payload);

export const updateCategory = (id: string, payload: Partial<CategoryPayload>) =>
  client.put<{ category: Category }>(`/categories/${id}`, payload);

export const deleteCategory = (id: string) =>
  client.delete<{ message: string }>(`/categories/${id}`);
