import { v4 as uuidv4 } from 'uuid';

/**
 * 퀴즈 세션 관리 유틸리티
 * localStorage를 사용하여 퀴즈 세션 데이터를 관리합니다.
 */

const SESSION_PREFIX = 'quiz_session_';

/**
 * 카테고리 ID를 카테고리 번호로 매핑
 */
const CATEGORY_MAP = {
  1: { name: 'Model Example', category: 1 },
  2: { name: 'Small Talk', category: 2 },
  3: { name: 'Cases in Point', category: 3 },
  4: { name: 'Today Quiz', category: 4 },
  5: { name: 'Wrong Answers', category: 5 },
  6: { name: 'Favorites', category: 6 },
  7: { name: 'Random Review', category: 7 }
};

/**
 * 새로운 퀴즈 세션을 생성합니다.
 * @param {number} categoryId - 카테고리 ID (1-6)
 * @param {number} day - Day 번호 (기본값: 1)
 * @param {Array<number>} questionIds - 문제 ID 배열
 * @param {string} inputMode - 입력 모드 ('voice' | 'keyboard', 기본값: 'keyboard')
 * @returns {string} 생성된 세션 ID
 */
export const createSession = (categoryId, day = 1, questionIds = [], inputMode = 'keyboard') => {
  const sessionId = uuidv4();
  const categoryInfo = CATEGORY_MAP[categoryId];

  if (!categoryInfo) {
    throw new Error(`Invalid category ID: ${categoryId}`);
  }

  const session = {
    sessionId,
    category: categoryInfo.category,
    categoryName: categoryInfo.name,
    day,
    startTime: new Date().toISOString(),
    inputMode,

    // 문제 관리
    questionIds: questionIds,
    currentQuestionIndex: 0,
    currentQuestionId: questionIds[0] || null,
    completedQuestionIds: [],

    // 사용자 개인화 정보 (나중에 API에서 가져올 수 있음)
    userPreferences: {
      favoriteIds: [],
      starredIds: []
    }
  };

  // localStorage에 세션 저장
  const key = `${SESSION_PREFIX}${sessionId}`;
  localStorage.setItem(key, JSON.stringify(session));

  return sessionId;
};

/**
 * 세션 ID로 세션 데이터를 가져옵니다.
 * @param {string} sessionId - 세션 ID
 * @returns {Object|null} 세션 데이터 또는 null
 */
export const getSession = (sessionId) => {
  if (!sessionId) return null;

  const key = `${SESSION_PREFIX}${sessionId}`;
  const sessionData = localStorage.getItem(key);

  if (!sessionData) return null;

  try {
    return JSON.parse(sessionData);
  } catch {
    return null;
  }
};

/**
 * 세션 데이터를 업데이트합니다.
 * @param {string} sessionId - 세션 ID
 * @param {Object} updates - 업데이트할 필드들
 * @returns {boolean} 성공 여부
 */
export const updateSession = (sessionId, updates) => {
  const session = getSession(sessionId);

  if (!session) {
    return false;
  }

  // 업데이트 적용
  const updatedSession = {
    ...session,
    ...updates,
    // 중첩 객체는 별도로 처리
    userPreferences: updates.userPreferences
      ? { ...session.userPreferences, ...updates.userPreferences }
      : session.userPreferences
  };

  const key = `${SESSION_PREFIX}${sessionId}`;
  localStorage.setItem(key, JSON.stringify(updatedSession));

  return true;
};

export const markQuestionForReview = (sessionId, questionId) => {
  const session = getSession(sessionId);
  if (questionId == null || session?.questionIds[session.currentQuestionIndex] !== questionId) return false;

  const reviewQuestionIds = session.reviewQuestionIds ?? [];
  if (session.currentQuestionNeedsReview) return true;
  return updateSession(sessionId, {
    reviewQuestionIds: [...new Set([...reviewQuestionIds, questionId])],
    currentQuestionNeedsReview: true
  });
};

export const isQuestionCompletedOnAdvance = (session, isCorrect) =>
  isCorrect && !session?.currentQuestionNeedsReview &&
  (session?.isReviewRound || !session?.reviewQuestionIds?.includes(session?.currentQuestionId));

export const getCompletedQuestionCount = (session) => {
  const review = new Set(session?.reviewQuestionIds);
  return session?.completedQuestionIds?.filter(id => !review.has(id)).length ?? 0;
};

export const moveToNextQuestion = (sessionId, isCorrect) => {
  const session = getSession(sessionId);
  if (!session) return false;

  const { questionIds, currentQuestionIndex } = session;
  const currentQuestionId = questionIds[currentQuestionIndex];
  if (currentQuestionId == null) return false;

  const completed = new Set(session.completedQuestionIds);
  const review = new Set(session.reviewQuestionIds ?? []);

  if (isQuestionCompletedOnAdvance(session, isCorrect)) {
    completed.add(currentQuestionId);
    review.delete(currentQuestionId);
  } else {
    review.add(currentQuestionId);
  }

  let nextIndex = currentQuestionIndex + 1;
  const isReviewRound = Boolean(session.isReviewRound || nextIndex >= questionIds.length);
  if (isReviewRound) {
    nextIndex = questionIds.findIndex((id, index) => index > currentQuestionIndex && review.has(id));
    if (nextIndex === -1) nextIndex = questionIds.findIndex(id => review.has(id));
  }

  const completedCount = getCompletedQuestionCount({
    completedQuestionIds: [...completed],
    reviewQuestionIds: [...review]
  });
  updateSession(sessionId, {
    currentQuestionIndex: nextIndex === -1 ? currentQuestionIndex : nextIndex,
    currentQuestionId: questionIds[nextIndex] ?? currentQuestionId,
    completedQuestionIds: [...completed],
    reviewQuestionIds: [...review],
    currentQuestionNeedsReview: false,
    isReviewRound: isReviewRound && (Boolean(session.isReviewRound) || nextIndex !== -1),
    progress: {
      completed: completedCount,
      total: questionIds.length,
      percentage: questionIds.length ? Math.round((completedCount / questionIds.length) * 100) : 0
    }
  });
  return nextIndex !== -1;
};

/**
 * 퀴즈 완료 여부를 확인합니다.
 * @param {string} sessionId - 세션 ID
 * @returns {boolean} 완료 여부
 */
export const isQuizCompleted = (sessionId) => {
  const session = getSession(sessionId);

  if (!session) return false;

  return (session.isReviewRound || session.currentQuestionIndex >= session.questionIds.length - 1) &&
         !session.reviewQuestionIds?.length &&
         session.completedQuestionIds.length === session.questionIds.length;
};

/**
 * 즐겨찾기를 토글합니다.
 * @param {string} sessionId - 세션 ID
 * @param {number} questionId - 문제 ID
 * @returns {boolean} 성공 여부
 */
export const toggleFavorite = (sessionId, questionId) => {
  const session = getSession(sessionId);

  if (!session) return false;

  // userPreferences가 없으면 초기화
  if (!session.userPreferences) {
    session.userPreferences = {
      favoriteIds: [],
      starredIds: []
    };
  }

  const favoriteIds = session.userPreferences.favoriteIds || [];
  const isFavorite = favoriteIds.includes(questionId);

  const updatedFavoriteIds = isFavorite
    ? favoriteIds.filter(id => id !== questionId)
    : [...favoriteIds, questionId];

  return updateSession(sessionId, {
    userPreferences: {
      ...session.userPreferences,
      favoriteIds: updatedFavoriteIds
    }
  });
};

/**
 * 별표(틀린문제)를 토글합니다.
 * @param {string} sessionId - 세션 ID
 * @param {number} questionId - 문제 ID
 * @returns {boolean} 성공 여부
 */
export const toggleStar = (sessionId, questionId) => {
  const session = getSession(sessionId);

  if (!session) return false;

  // userPreferences가 없으면 초기화
  if (!session.userPreferences) {
    session.userPreferences = {
      favoriteIds: [],
      starredIds: []
    };
  }

  const starredIds = session.userPreferences.starredIds || [];
  const isStarred = starredIds.includes(questionId);

  const updatedStarredIds = isStarred
    ? starredIds.filter(id => id !== questionId)
    : [...starredIds, questionId];

  return updateSession(sessionId, {
    userPreferences: {
      ...session.userPreferences,
      starredIds: updatedStarredIds
    }
  });
};

/**
 * 입력 모드를 변경합니다.
 * @param {string} sessionId - 세션 ID
 * @param {string} inputMode - 입력 모드 ('voice' | 'keyboard')
 * @returns {boolean} 성공 여부
 */
export const updateInputMode = (sessionId, inputMode) => {
  return updateSession(sessionId, { inputMode });
};

/**
 * 세션을 삭제합니다.
 * @param {string} sessionId - 세션 ID
 * @returns {boolean} 성공 여부
 */
export const deleteSession = (sessionId) => {
  if (!sessionId) return false;

  const key = `${SESSION_PREFIX}${sessionId}`;
  localStorage.removeItem(key);

  return true;
};
