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
  setDoc,
  arrayUnion,
  or,
} from 'firebase/firestore';
import { app } from '@/lib/firebase';
import type { Blog } from '@/types/blog';
import type { SavedKeyword } from '@/types/keyword';
import { GenerateContentStrategyOutputSchema } from '@/ai/types';
import type { GenerateContentStrategyOutput as Strategy, Topic } from '@/ai/types';
import type { Integration } from '@/types/integration';
import type { KnowledgeBaseItem } from '@/types/knowledge';
import type { Subscription } from '@/types/subscription';
import type { UserProfile } from '@/types/user';
import type { GSCConnection, GSCProperty } from '@/types/gsc';

const db = getFirestore(app);
const blogsCollection = collection(db, 'blogs');
const savedKeywordsCollection = collection(db, 'saved_keywords');
const savedStrategiesCollection = collection(db, 'saved_strategies');
const deploysCollection = collection(db, 'deploys');
const integrationsCollection = collection(db, 'integrations');
const knowledgeBaseCollection = collection(db, 'knowledge_base_items');
const subscriptionsCollection = collection(db, 'subscriptions');
const dailyUsageCollection = collection(db, 'daily_usage');
const usersCollection = collection(db, 'users');
const appsumoSignupsCollection = collection(db, 'appsumo_signups');
const workspacesCollection = collection(db, 'workspaces');
const gscConnectionsCollection = collection(db, 'gsc_connections');

// --- Blog Functions ---

export const addBlogPost = async (blogData: Partial<Omit<Blog, 'id' | 'createdAt' | 'updatedAt'>>) => {
  const docRef = await addDoc(blogsCollection, {
    ...blogData,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    status: blogData.status || 'Generated',
  });
  return docRef.id;
};

export const getUserBlogPosts = async (userId: string): Promise<Blog[]> => {
  const q = query(blogsCollection, where('userId', '==', userId));
  const querySnapshot = await getDocs(q);
  const blogs: Blog[] = [];
  querySnapshot.forEach((doc) => {
    const data = doc.data();
    blogs.push({
      id: doc.id,
      ...data,
      createdAt: data.createdAt?.toDate(),
      updatedAt: data.updatedAt?.toDate(),
    } as Blog);
  });
  return blogs.sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
};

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
  }
  return null;
};

export const updateBlogPost = async (blogId: string, dataToUpdate: Partial<Omit<Blog, 'id' | 'createdAt' | 'updatedAt'>>) => {
  const docRef = doc(db, 'blogs', blogId);
  await updateDoc(docRef, {
    ...dataToUpdate,
    updatedAt: serverTimestamp(),
  });
};

export const deleteBlogPost = async (blogId: string) => {
  const docRef = doc(db, 'blogs', blogId);
  await deleteDoc(docRef);
};

// --- Workspace Functions ---

export interface Workspace {
  id: string;
  userId: string;
  name: string;
  createdAt: Date;
  participants?: string[];
}

export const addWorkspace = async (workspaceData: { userId: string; name: string }) => {
  const docRef = await addDoc(workspacesCollection, {
    ...workspaceData,
    participants: [workspaceData.userId],
    createdAt: serverTimestamp(),
  });
  return docRef.id;
};

export const getUserWorkspaces = async (userId: string): Promise<Workspace[]> => {
  const q = query(
    workspacesCollection,
    or(where('userId', '==', userId), where('participants', 'array-contains', userId))
  );
  const querySnapshot = await getDocs(q);
  const workspaces: Workspace[] = [];
  querySnapshot.forEach((doc) => {
    const data = doc.data();
    workspaces.push({
      id: doc.id,
      ...data,
      createdAt: data.createdAt?.toDate() || new Date(),
    } as Workspace);
  });
  return workspaces.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
};

export const getWorkspace = async (workspaceId: string): Promise<Workspace | null> => {
  const docRef = doc(db, 'workspaces', workspaceId);
  const docSnap = await getDoc(docRef);
  if (docSnap.exists()) {
    const data = docSnap.data();
    return { id: docSnap.id, ...data, createdAt: data.createdAt?.toDate() } as Workspace;
  }
  return null;
};

export const joinWorkspace = async (workspaceId: string, userId: string) => {
  const docRef = doc(db, 'workspaces', workspaceId);
  await updateDoc(docRef, {
    participants: arrayUnion(userId)
  });
};

export const deleteWorkspace = async (workspaceId: string) => {
  const docRef = doc(db, 'workspaces', workspaceId);
  await deleteDoc(docRef);
};

export const getWorkspaceBlogs = async (workspaceId: string): Promise<Blog[]> => {
  const q = query(blogsCollection, where('workspaceId', '==', workspaceId));
  const querySnapshot = await getDocs(q);
  const blogs: Blog[] = [];
  querySnapshot.forEach((doc) => {
    const data = doc.data();
    blogs.push({
      id: doc.id,
      ...data,
      createdAt: data.createdAt?.toDate(),
      updatedAt: data.updatedAt?.toDate(),
    } as Blog);
  });
  return blogs;
};

// --- Keyword Functions ---

export const addSavedKeyword = async (keywordData: Omit<SavedKeyword, 'id' | 'createdAt'>) => {
  const docRef = await addDoc(savedKeywordsCollection, {
    ...keywordData,
    createdAt: serverTimestamp(),
  });
  return docRef.id;
};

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
  return keywords.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
};

export const deleteSavedKeyword = async (keywordId: string) => {
    const docRef = doc(db, 'saved_keywords', keywordId);
    await deleteDoc(docRef);
};

// --- Strategy Functions ---

export type SavedStrategy = Strategy & {
    id?: string;
    userId: string;
    createdAt?: Date;
    keyword: string;
};
export type { Topic };

export const addSavedStrategy = async (strategyData: Omit<SavedStrategy, 'id' | 'createdAt'>): Promise<string> => {
    const docRef = await addDoc(savedStrategiesCollection, {
        ...strategyData,
        createdAt: serverTimestamp(),
    });
    return docRef.id;
};

export const getSavedStrategies = async (userId: string): Promise<SavedStrategy[]> => {
    const q = query(savedStrategiesCollection, where('userId', '==', userId));
    const querySnapshot = await getDocs(q);
    const strategies: SavedStrategy[] = [];
    const defaultDate = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

    querySnapshot.forEach((doc) => {
        const data = doc.data();
        if (data.pillarTopic && !data.pillarTopic.publishDate) {
            data.pillarTopic.publishDate = defaultDate;
        }
        if (data.clusterTopics && Array.isArray(data.clusterTopics)) {
            data.clusterTopics.forEach((topic: any) => {
                if (topic && !topic.publishDate) {
                    topic.publishDate = defaultDate;
                }
            });
        }
        const parsedStrategy = GenerateContentStrategyOutputSchema.parse(data);
        strategies.push({
            id: doc.id,
            ...parsedStrategy,
            userId: data.userId,
            keyword: data.keyword,
            createdAt: data.createdAt?.toDate(),
        });
    });
    return strategies.sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
};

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

export const deleteSavedStrategy = async (strategyId: string): Promise<void> => {
    const docRef = doc(db, 'saved_strategies', strategyId);
    await deleteDoc(docRef);
};

// --- Deploy Functions ---

export type Deploy = SavedStrategy & {
    id: string;
    strategyId: string;
};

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
        rankingProbability: strategy.rankingProbability,
        strategySummary: strategy.strategySummary,
        competition: strategy.competition,
        language: strategy.language,
        createdAt: serverTimestamp(),
    };
    const docRef = await addDoc(deploysCollection, deployData);
    return docRef.id;
};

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
    }
    return null;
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
    return items.sort((a, b) => (b.createdAt?.getTime() || 0) - (a.createdAt?.getTime() || 0));
};

export const deleteKnowledgeBaseItem = async (itemId: string): Promise<void> => {
    const docRef = doc(db, 'knowledge_base_items', itemId);
    await deleteDoc(docRef);
};

// --- User Profile Functions ---
export const getUserProfile = async (userId: string): Promise<UserProfile | null> => {
    if (!userId) return null;
    const docRef = doc(db, 'users', userId);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
        const data = docSnap.data();
        return {
            id: docSnap.id,
            ...data,
            trialStartDate: data.trialStartDate?.toDate(),
            trialEndDate: data.trialEndDate?.toDate(),
            updatedAt: data.updatedAt?.toDate(),
        } as UserProfile;
    }
    return null;
};

export const updateUserProfile = async (userId: string, data: Partial<UserProfile>): Promise<void> => {
    const docRef = doc(db, 'users', userId);
    await setDoc(docRef, { ...data, updatedAt: serverTimestamp() }, { merge: true });
};

// --- Usage Tracking Functions ---
export const getDailyUsage = async (userId: string): Promise<{ blogGenerations: number }> => {
    if (!userId) return { blogGenerations: 0 };
    const today = new Date().toISOString().split('T')[0];
    const usageDocId = `${userId}_${today}`;
    const docRef = doc(db, 'daily_usage', usageDocId);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
        return { blogGenerations: docSnap.data().blogGenerations || 0 };
    }
    return { blogGenerations: 0 };
};

export const checkAndIncrementUsage = async (userId: string, usageType: 'blogGenerations', limit: number): Promise<void> => {
    const today = new Date().toISOString().split('T')[0];
    const usageDocId = `${userId}_${today}`;
    const docRef = doc(db, 'daily_usage', usageDocId);
    try {
        await runTransaction(db, async (transaction) => {
            const usageDoc = await transaction.get(docRef);
            if (!usageDoc.exists()) {
                transaction.set(docRef, {
                    userId: userId,
                    date: today,
                    [usageType]: 1,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp(),
                });
            } else {
                const currentUsage = usageDoc.data()[usageType] || 0;
                if (currentUsage >= limit) {
                    throw new Error("Usage limit reached for today.");
                }
                transaction.update(docRef, {
                    [usageType]: currentUsage + 1,
                    updatedAt: serverTimestamp(),
                });
            }
        });
    } catch (error: any) {
        throw error;
    }
};

// --- Subscription and Stripe Management ---
const STRIPE_PRICE_TO_PLAN_ID: Record<string, 'standard' | 'pro'> = {
    'price_1SoJa2Bb9vurwv8FschJLMYV': 'standard',
    'price_1SoJayBb9vurwv8FAZzqTTqL': 'standard',
    'price_1SoLGYBb9vurwv8Fhu51r5Wd': 'pro',
    'price_1SoJcMBb9vurwv8Ftm7EIhYp': 'pro',
};

export const manageUserSubscription = async ({
  userId,
  stripeCustomerId,
  stripeSubscriptionId,
  isSubscribed,
  planId,
}: {
  userId?: string;
  stripeCustomerId?: string;
  stripeSubscriptionId: string;
  isSubscribed: boolean;
  planId?: string;
}) => {
  let internalUserId = userId;
  if (!internalUserId) {
    const q = query(usersCollection, where('stripeSubscriptionId', '==', stripeSubscriptionId));
    const querySnapshot = await getDocs(q);
    if (querySnapshot.empty) return;
    internalUserId = querySnapshot.docs[0].id;
  }
  const userDocRef = doc(db, 'users', internalUserId);
  const dataToUpdate: Partial<UserProfile> = {
    isPaid: isSubscribed,
    stripeSubscriptionId: stripeSubscriptionId,
    planId: planId ? STRIPE_PRICE_TO_PLAN_ID[planId] : undefined,
    trialStatus: 'trial_expired',
  };
  if (stripeCustomerId) dataToUpdate.stripeCustomerId = stripeCustomerId;
  await setDoc(userDocRef, dataToUpdate, { merge: true });
};

export const activateAppSumoLicense = async (userId: string, licenseKey: string, tier: string): Promise<void> => {
  const userRef = doc(db, 'users', userId);
  const signupDocRef = doc(db, 'appsumo_signups', licenseKey);
  await setDoc(signupDocRef, { userId, licenseKey, tier, activatedAt: serverTimestamp() }, { merge: true });
  await setDoc(userRef, { lifetimeTier: tier, isPaid: true, planId: 'pro', licenseKey, trialStatus: 'trial_expired' }, { merge: true });
};

export const syncAppSumoLicense = async (userId: string): Promise<boolean> => {
  const q = query(appsumoSignupsCollection, where('userId', '==', userId));
  const snapshot = await getDocs(q);
  if (snapshot.empty) return false;

  const signupDoc = snapshot.docs[0];
  const data = signupDoc.data();
  const { tier, licenseKey } = data;

  if (!tier) return false;

  const userRef = doc(db, 'users', userId);
  const userSnap = await getDoc(userRef);
  const userData = userSnap.data();

  if (userData?.isPaid && userData?.lifetimeTier === tier) return false;

  await setDoc(userRef, {
    lifetimeTier: tier,
    isPaid: true,
    planId: 'pro',
    licenseKey: licenseKey || signupDoc.id,
    trialStatus: 'trial_expired',
  }, { merge: true });

  return true;
};

// --- Google Search Console Functions ---

export const getGSCConnection = async (userId: string): Promise<GSCConnection | null> => {
  if (!userId) return null;
  const docRef = doc(db, 'gsc_connections', userId);
  const docSnap = await getDoc(docRef);
  if (docSnap.exists()) {
    const data = docSnap.data();
    return {
      id: docSnap.id,
      ...data,
      expiresAt: data.expiresAt?.toDate?.() ?? new Date(data.expiresAt),
      createdAt: data.createdAt?.toDate?.() ?? new Date(data.createdAt),
      updatedAt: data.updatedAt?.toDate?.() ?? new Date(data.updatedAt),
      properties: (data.properties || []).map((p: any) => ({
        ...p,
        connectedAt: p.connectedAt?.toDate?.() ?? new Date(p.connectedAt),
      })),
    } as GSCConnection;
  }
  return null;
};

export const saveGSCConnection = async (userId: string, data: Partial<GSCConnection>): Promise<void> => {
  const docRef = doc(db, 'gsc_connections', userId);
  await setDoc(docRef, { ...data, updatedAt: serverTimestamp() }, { merge: true });
};

export const deleteGSCConnection = async (userId: string): Promise<void> => {
  const docRef = doc(db, 'gsc_connections', userId);
  await deleteDoc(docRef);
};

// --- PageSpeed Results Functions ---

export const savePageSpeedResult = async (
  userId: string,
  propertyUrl: string,
  pageUrl: string,
  strategy: string,
  result: any
): Promise<void> => {
  const docId = Buffer.from(`${userId}_${strategy}_${pageUrl}`).toString('base64').replace(/[/+=]/g, '_').slice(0, 128);
  const docRef = doc(db, 'pagespeed_results', docId);
  await setDoc(docRef, {
    userId,
    propertyUrl,
    pageUrl,
    strategy,
    result,
    analyzedAt: serverTimestamp(),
  }, { merge: true });
};

export const getPageSpeedResults = async (
  userId: string,
  propertyUrl: string,
  strategy: string
): Promise<Record<string, any>> => {
  const q = query(
    collection(db, 'pagespeed_results'),
    where('userId', '==', userId),
    where('propertyUrl', '==', propertyUrl),
    where('strategy', '==', strategy)
  );
  const snap = await getDocs(q);
  const results: Record<string, any> = {};
  snap.forEach((d) => {
    const data = d.data();
    results[data.pageUrl] = {
      ...data.result,
      analyzedAt: data.analyzedAt?.toDate?.()?.toISOString() ?? null,
    };
  });
  return results;
};

// --- SEO Audit Results Functions ---

export const saveSeoAuditResult = async (
  userId: string,
  propertyUrl: string,
  auditData: any,
  aiAnalysis: any
): Promise<void> => {
  const docId = Buffer.from(`${userId}_${propertyUrl}`).toString('base64').replace(/[/+=]/g, '_').slice(0, 128);
  const docRef = doc(db, 'seo_audit_results', docId);
  await setDoc(docRef, {
    userId,
    propertyUrl,
    auditData,
    aiAnalysis,
    auditedAt: serverTimestamp(),
  }, { merge: true });
};

export const getSeoAuditResult = async (
  userId: string,
  propertyUrl: string
): Promise<any | null> => {
  const docId = Buffer.from(`${userId}_${propertyUrl}`).toString('base64').replace(/[/+=]/g, '_').slice(0, 128);
  const docRef = doc(db, 'seo_audit_results', docId);
  const snap = await getDoc(docRef);
  if (!snap.exists()) return null;
  const data = snap.data();
  return {
    ...data,
    auditedAt: data.auditedAt?.toDate?.()?.toISOString() ?? null,
  };
};

// --- Backlink Audit Results Functions ---

export const saveBacklinkResult = async (
  userId: string,
  propertyUrl: string,
  backlinkData: any,
): Promise<void> => {
  const docId = Buffer.from(`${userId}_${propertyUrl}`).toString('base64').replace(/[/+=]/g, '_').slice(0, 128);
  const docRef = doc(db, 'backlink_results', docId);
  await setDoc(docRef, {
    userId,
    propertyUrl,
    backlinkData,
    fetchedAt: serverTimestamp(),
  }, { merge: true });
};

export const getBacklinkResult = async (
  userId: string,
  propertyUrl: string
): Promise<any | null> => {
  const docId = Buffer.from(`${userId}_${propertyUrl}`).toString('base64').replace(/[/+=]/g, '_').slice(0, 128);
  const docRef = doc(db, 'backlink_results', docId);
  const snap = await getDoc(docRef);
  if (!snap.exists()) return null;
  const data = snap.data();
  return {
    ...data,
    fetchedAt: data.fetchedAt?.toDate?.()?.toISOString() ?? null,
  };
};

// --- Backlink AI Audit Functions ---

export const saveBacklinkAudit = async (
  userId: string,
  propertyUrl: string,
  auditResult: any,
): Promise<void> => {
  const docId = Buffer.from(`${userId}_${propertyUrl}`).toString('base64').replace(/[/+=]/g, '_').slice(0, 128);
  const docRef = doc(db, 'backlink_audits', docId);
  await setDoc(docRef, {
    userId,
    propertyUrl,
    auditResult,
    analyzedAt: serverTimestamp(),
  }, { merge: true });
};

export const getBacklinkAudit = async (
  userId: string,
  propertyUrl: string
): Promise<any | null> => {
  const docId = Buffer.from(`${userId}_${propertyUrl}`).toString('base64').replace(/[/+=]/g, '_').slice(0, 128);
  const docRef = doc(db, 'backlink_audits', docId);
  const snap = await getDoc(docRef);
  if (!snap.exists()) return null;
  const data = snap.data();
  return {
    ...data,
    analyzedAt: data.analyzedAt?.toDate?.()?.toISOString() ?? null,
  };
};
