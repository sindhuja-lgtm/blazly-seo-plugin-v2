import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  query,
  where,
  doc,
  getDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { app } from '@/lib/firebase';
import type { Blog } from '@/types/blog';
import type { SavedKeyword } from '@/types/keyword';

const db = getFirestore(app);
const blogsCollection = collection(db, 'blogs');
const savedKeywordsCollection = collection(db, 'saved_keywords');

// Create a new blog post
export const addBlogPost = async (blogData: Omit<Blog, 'id' | 'createdAt' | 'updatedAt'>) => {
  const docRef = await addDoc(blogsCollection, {
    ...blogData,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
};

// Get all blog posts for a user
export const getUserBlogPosts = async (userId: string): Promise<Blog[]> => {
  const q = query(blogsCollection, where('userId', '==', userId));
  const querySnapshot = await getDocs(q);
  const blogs: Blog[] = [];
  querySnapshot.forEach((doc) => {
    const data = doc.data();
    blogs.push({
      id: doc.id,
      ...data,
      // Convert Firestore Timestamps to Date objects
      createdAt: data.createdAt?.toDate(),
      updatedAt: data.updatedAt?.toDate(),
    } as Blog);
  });
  return blogs;
};

// Get a single blog post by ID
export const getBlogPost = async (blogId: string): Promise<Blog | null> => {
  const docRef = doc(db, 'blogs', blogId);
  const docSnap = await getDoc(docRef);

  if (docSnap.exists()) {
    const data = docSnap.data();
    return {
      id: docSnap.id,
      ...data,
      createdAt: data.createdAt?.toDate(),
      updatedAt: data.updatedAt?.toDate(),
    } as Blog;
  } else {
    return null;
  }
};

// Update a blog post
export const updateBlogPost = async (blogId: string, dataToUpdate: Partial<Blog>) => {
  const docRef = doc(db, 'blogs', blogId);
  await updateDoc(docRef, {
    ...dataToUpdate,
    updatedAt: serverTimestamp(),
  });
};

// Delete a blog post
export const deleteBlogPost = async (blogId: string) => {
  const docRef = doc(db, 'blogs', blogId);
  await deleteDoc(docRef);
};

// Create a new saved keyword
export const addSavedKeyword = async (keywordData: Omit<SavedKeyword, 'id' | 'createdAt'>) => {
  const docRef = await addDoc(savedKeywordsCollection, {
    ...keywordData,
    createdAt: serverTimestamp(),
  });
  return docRef.id;
};
