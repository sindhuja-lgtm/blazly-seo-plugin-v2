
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
  orderBy,
  Timestamp,
  runTransaction,
} from 'firebase/firestore';
import { app } from '@/lib/firebase';
import type { Blog } from '@/types/blog';
import type { SavedKeyword } from '@/types/keyword';
import { GenerateContentStrategyOutputSchema } from '@/ai/types';
import type { GenerateContentStrategyOutput as Strategy, Topic } from '@/ai/types';
import type { Integration } from '@/types/integration';
import type { KnowledgeBaseItem } from '@/types/knowledge';
import type { Subscription } from '@/types/subscription';


const db = getFirestore(app);
const blogsCollection = collection(db, 'blogs');
const savedKeywordsCollection = collection(db, 'saved_keywords');
const savedStrategiesCollection = collection(db, 'saved_strategies');
const deploysCollection = collection(db, 'deploys');
const integrationsCollection = collection(db, 'integrations');
const knowledgeBaseCollection = collection(db, 'knowledge_base_items');
const subscriptionsCollection = collection(db, 'subscriptions');
const dailyUsageCollection = collection(db, 'daily_usage');


// Create a new blog post
export const addBlogPost = async (blogData: Partial<Omit<Blog, 'id' | 'createdAt' | 'updatedAt'>>) => {
  const docRef = await addDoc(blogsCollection, {
    ...blogData,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    status: blogData.status || 'Generated',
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
  // Sort on the client-side to avoid needing a composite index
  return blogs.sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
};

// Get a single blog post by ID
export const getBlogPost = async (blogId: string): Promise<Blog | null> => {
  if (!blogId) return null;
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
    console.error(`No blog post found with id: ${blogId}`);
    return null;
  }
};

// Update a blog post
export const updateBlogPost = async (blogId: string, dataToUpdate: Partial<Omit<Blog, 'id' | 'createdAt' | 'updatedAt'>>) => {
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

// Get all saved keywords for a user
export const getSavedKeywords = async (userId: string): Promise<SavedKeyword[]> => {
  const q = query(savedKeywordsCollection, where('userId', '==', userId));
  const querySnapshot = await getDocs(q);
  const keywords: SavedKeyword[] = [];
  querySnapshot.forEach((doc) => {
    const data = doc.data();
    keywords.push({
      id: doc.id,
      userId: data.userId,
      keyword: data.keyword,
      avgMonthlySearches: data.avgMonthlySearches,
      competition: data.competition,
      createdAt: data.createdAt?.toDate(),
    } as SavedKeyword);
  });

  // Sort by createdAt date in descending order on the client-side
  return keywords.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
};


// Delete a saved keyword
export const deleteSavedKeyword = async (keywordId: string) => {
    const docRef = doc(db, 'saved_keywords', keywordId);
    await deleteDoc(docRef);
};

// --- Strategy Functions ---

// Define the type for saving a strategy, which is the output of the generation flow plus a userId
export type SavedStrategy = Strategy & {
    id?: string;
    userId: string;
    createdAt?: Date;
    keyword: string;
};
export type { Topic };

// Create a new saved strategy
export const addSavedStrategy = async (strategyData: Omit<SavedStrategy, 'id' | 'createdAt'>): Promise<string> => {
    const docRef = await addDoc(savedStrategiesCollection, {
        ...strategyData,
        createdAt: serverTimestamp(),
    });
    return docRef.id;
};

// Get all saved strategies for a user
export const getSavedStrategies = async (userId: string): Promise<SavedStrategy[]> => {
    const q = query(savedStrategiesCollection, where('userId', '==', userId));
    const querySnapshot = await getDocs(q);
    const strategies: SavedStrategy[] = [];
    querySnapshot.forEach((doc) => {
        const data = doc.data();
        strategies.push({
            id: doc.id,
            ...data,
            createdAt: data.createdAt?.toDate(),
        } as SavedStrategy);
    });
    return strategies.sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
};

// Get a single saved strategy
export const getSavedStrategy = async (strategyId: string): Promise<SavedStrategy | null> => {
  if (!strategyId) return null;
  const docRef = doc(db, 'saved_strategies', strategyId);
  const docSnap = await getDoc(docRef);
  if (docSnap.exists()) {
    const data = docSnap.data();
    return {
      id: docSnap.id,
      ...data,
      createdAt: data.createdAt?.toDate(),
    } as SavedStrategy;
  }
  return null;
}

// Delete a saved strategy
export const deleteSavedStrategy = async (strategyId: string): Promise<void> => {
    const docRef = doc(db, 'saved_strategies', strategyId);
    await deleteDoc(docRef);
};


// --- Deploy Functions ---

export type Deploy = {
    id: string;
    userId: string;
    strategyId: string;
    keyword: string;
    pillarTopic: Topic;
    clusterTopics: Topic[];
    createdAt: Date;
};

// Create a new deploy document from a strategy
export const addDeploy = async (strategy: SavedStrategy): Promise<string> => {
    if (!strategy.id || !strategy.userId) {
        throw new Error("Strategy must have an ID and userId to be deployed.");
    }
    const deployData = {
        userId: strategy.userId,
        strategyId: strategy.id,
        keyword: strategy.keyword,
        pillarTopic: strategy.pillarTopic,
        clusterTopics: strategy.clusterTopics,
        createdAt: serverTimestamp(),
    };
    const docRef = await addDoc(deploysCollection, deployData);
    return docRef.id;
};


// Get a single deploy document
export const getDeploy = async (deployId: string): Promise<Deploy | null> => {
    if (!deployId) return null;
    const docRef = doc(db, 'deploys', deployId);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
        const data = docSnap.data();
        return {
            id: docSnap.id,
            ...data,
            createdAt: data.createdAt?.toDate(),
        } as Deploy;
    } else {
        throw new Error(`Deployment document not found for ID: ${deployId}`);
    }
};

// --- Integration Functions ---
export const addIntegration = async (integrationData: Omit<Integration, 'id' | 'createdAt'>): Promise<string> => {
    const docRef = await addDoc(integrationsCollection, {
        ...integrationData,
        createdAt: serverTimestamp(),
    });
    return docRef.id;
};

export const getIntegrations = async (userId: string): Promise<Integration[]> => {
    const q = query(integrationsCollection, where('userId', '==', userId));
    const querySnapshot = await getDocs(q);
    const integrations: Integration[] = [];
    querySnapshot.forEach(doc => {
        const data = doc.data();
        integrations.push({
            id: doc.id,
            ...data,
            createdAt: data.createdAt.toDate(),
        } as Integration);
    });
    return integrations;
};

export const getIntegration = async (integrationId: string): Promise<Integration | null> => {
    const docRef = doc(db, 'integrations', integrationId);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
        const data = docSnap.data();
        return {
            id: docSnap.id,
            ...data,
            createdAt: data.createdAt.toDate(),
        } as Integration;
    }
    return null;
};

export const updateIntegration = async (integrationId: string, credentials: Integration['credentials']) => {
    const docRef = doc(db, 'integrations', integrationId);
    await updateDoc(docRef, {
        credentials,
        updatedAt: serverTimestamp(),
    });
};

export const deleteIntegration = async (integrationId: string): Promise<void> => {
    const docRef = doc(db, 'integrations', integrationId);
    await deleteDoc(docRef);
};


// --- Knowledge Base Functions ---

export const saveToKnowledgeBase = async (itemData: Omit<KnowledgeBaseItem, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> => {
  const docRef = await addDoc(knowledgeBaseCollection, {
    ...itemData,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return docRef.id;
};

export const getKnowledgeBaseItems = async (userId: string): Promise<KnowledgeBaseItem[]> => {
    const q = query(knowledgeBaseCollection, where('userId', '==', userId));
    const querySnapshot = await getDocs(q);
    const items: KnowledgeBaseItem[] = [];
    querySnapshot.forEach((doc) => {
      const data = doc.data();
      items.push({
        id: doc.id,
        ...data,
        createdAt: data.createdAt?.toDate(),
        updatedAt: data.updatedAt?.toDate(),
      } as KnowledgeBaseItem);
    });
    // Sort client-side to avoid needing a composite index in Firestore
    return items.sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
};

export const deleteKnowledgeBaseItem = async (itemId: string): Promise<void> => {
    const docRef = doc(db, 'knowledge_base_items', itemId);
    await deleteDoc(docRef);
};

// --- Subscription Functions ---
export const addUserSubscription = async (subscriptionData: Omit<Subscription, 'id' | 'createdAt'>): Promise<string> => {
    const docRef = await addDoc(subscriptionsCollection, {
      ...subscriptionData,
      createdAt: serverTimestamp(),
    });
    return docRef.id;
};

export const getIsSubscribed = async (userId: string | undefined, userEmail: string | null | undefined): Promise<boolean> => {
    // Admin override
    if (userEmail === 'jerrytonsurya@gmail.com') {
        return true;
    }

    if (!userId) return false;
    
    const q = query(
        subscriptionsCollection, 
        where('userId', '==', userId), 
        where('status', '==', 'active')
    );
    const querySnapshot = await getDocs(q);
    return !querySnapshot.empty;
};


// --- Usage Limit Functions ---

export const getMonthlyBlogCount = async (userId: string): Promise<number> => {
    if (!userId) return 0;
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const q = query(
        blogsCollection, 
        where('userId', '==', userId),
        where('createdAt', '>=', Timestamp.fromDate(startOfMonth))
    );
    const querySnapshot = await getDocs(q);
    return querySnapshot.size;
};

export const getMonthlyStrategyCount = async (userId: string): Promise<number> => {
    if (!userId) return 0;
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const q = query(
        savedStrategiesCollection, 
        where('userId', '==', userId),
        where('createdAt', '>=', Timestamp.fromDate(startOfMonth))
    );
    const querySnapshot = await getDocs(q);
    return querySnapshot.size;
};


type DailyUsageType = 'keywordSearches';

interface DailyUsage {
    keywordSearches?: number;
}

export const checkAndIncrementUsage = async (userId: string, type: DailyUsageType, limit: number): Promise<boolean> => {
    if (!userId) throw new Error("User ID is required.");

    const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
    const docRef = doc(dailyUsageCollection, `${userId}_${today}`);

    try {
        await runTransaction(db, async (transaction) => {
            const docSnap = await transaction.get(docRef);

            if (!docSnap.exists()) {
                transaction.set(docRef, { userId, date: today, [type]: 1 });
            } else {
                const currentUsage = docSnap.data()?.[type] || 0;
                if (currentUsage >= limit) {
                    throw new Error("Usage limit reached for today.");
                }
                transaction.update(docRef, { [type]: currentUsage + 1 });
            }
        });
        return true; // Increment successful
    } catch (error: any) {
        if (error.message.includes("Usage limit reached")) {
            return false; // Limit was reached
        }
        console.error("Transaction failed: ", error);
        throw error; // Re-throw other errors
    }
};

export const getDailyUsage = async (userId: string, type: DailyUsageType): Promise<number> => {
    if (!userId) return 0;
    const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
    const docRef = doc(dailyUsageCollection, `${userId}_${today}`);
    const docSnap = await getDoc(docRef);

    if (docSnap.exists()) {
        return docSnap.data()?.[type] || 0;
    }
    return 0;
};
