/**
 * Sale Service
 *
 * CRUD operations for sales tracking
 */

import {
  getFirestore,
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  Timestamp,
} from 'firebase/firestore';
import { app } from '../lib/firebase/client';
import type { Sale } from '../types/sale';

const db = getFirestore(app);
const salesCollection = collection(db, 'Sales');

/**
 * Create a new sale record
 */
export async function createSale(saleData: Omit<Sale, 'id'>): Promise<string> {
  try {
    const docRef = await addDoc(salesCollection, {
      ...saleData,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    });
    return docRef.id;
  } catch (error) {
    console.error('Error creating sale:', error);
    throw error;
  }
}

/**
 * Update an existing sale
 */
export async function updateSale(
  saleId: string,
  updates: Partial<Omit<Sale, 'id' | 'userId' | 'createdAt'>>
): Promise<void> {
  try {
    const saleRef = doc(salesCollection, saleId);
    await updateDoc(saleRef, {
      ...updates,
      updatedAt: Timestamp.now(),
    });
  } catch (error) {
    console.error('Error updating sale:', error);
    throw error;
  }
}

/**
 * Delete a sale record
 */
export async function deleteSale(saleId: string): Promise<void> {
  try {
    const saleRef = doc(salesCollection, saleId);
    await deleteDoc(saleRef);
  } catch (error) {
    console.error('Error deleting sale:', error);
    throw error;
  }
}

/**
 * Get all sales for a user
 */
export async function getSalesForUser(
  userId: string,
  limitCount: number = 100
): Promise<Sale[]> {
  try {
    const q = query(
      salesCollection,
      where('userId', '==', userId),
      orderBy('saleDate', 'desc'),
      limit(limitCount)
    );

    const querySnapshot = await getDocs(q);
    const sales: Sale[] = [];

    querySnapshot.forEach((doc) => {
      const data = doc.data();
      sales.push({
        id: doc.id,
        userId: data.userId,
        itemId: data.itemId,
        itemName: data.itemName,
        itemImageUrl: data.itemImageUrl,
        saleDate: data.saleDate,
        salePrice: data.salePrice,
        costPrice: data.costPrice,
        profit: data.profit,
        profitMargin: data.profitMargin,
        marketplace: data.marketplace,
        marketplaceUrl: data.marketplaceUrl,
        delistStatus: data.delistStatus,
        createdAt: data.createdAt?.toDate?.()?.toISOString?.() || data.createdAt,
        updatedAt: data.updatedAt?.toDate?.()?.toISOString?.() || data.updatedAt,
        notes: data.notes,
      });
    });

    return sales;
  } catch (error) {
    console.error('Error fetching sales:', error);
    throw error;
  }
}

/**
 * Bulk delete sales
 */
export async function bulkDeleteSales(saleIds: string[]): Promise<void> {
  try {
    const deletePromises = saleIds.map((saleId) => {
      const saleRef = doc(salesCollection, saleId);
      return deleteDoc(saleRef);
    });

    await Promise.all(deletePromises);
  } catch (error) {
    console.error('Error bulk deleting sales:', error);
    throw error;
  }
}
