import { useEffect, useRef, useState } from 'react';
import { IconButton } from '../ui/Button';
import { getVoiceAnswerParts } from '../../utils/grading';
import { getIcon } from '../../utils/iconMap';
import SpellingFeedback from './SpellingFeedback';
import './QuizContent.css';

// 카테고리 ID를 이름으로 변환하는 함수
const getCategoryName = (categoryId) => {
  const categoryMap = {
    1: 'Model Example',
    2: 'Small Talk',
    3: 'Cases in Point'
  };
  return categoryMap[categoryId] || 'Unknown Category';
};

export const QuizContent = ({
  question,
  userAnswer = '',
  voiceStatus = 'idle',
  inputMode = 'voice',
  quizMode = 'solving',
  showHint = false,
  showAnswer = false,
  keywordInputs = {},
  missedVoiceKeywords = [],
  spellingAttempt = 0,
  submittedSpellingInputs = null,
  onKeywordInputChange,
  onKeywordKeyDown,
  onInputModeChange,
  onFavoriteToggle,
  onStarToggle,
  onClearHintAnswer,  // 힌트/정답 해제 콜백
  isFavorite = false,
  isStarred = false,
  gradingResult = null,
  isVoiceListening = false
}) => {
  const [isEnglishVisible, setIsEnglishVisible] = useState(false);
  const englishSentenceRef = useRef(null);
  const focusOnRevealRef = useRef(false);

  useEffect(() => {
    if (!focusOnRevealRef.current || !isEnglishVisible || inputMode !== 'keyboard') return;
    englishSentenceRef.current?.querySelector('input[data-keyword]')?.focus();
    focusOnRevealRef.current = false;
  }, [isEnglishVisible, inputMode]);

  const handleRevealQuiz = () => {
    if (quizMode === 'solving' && window.matchMedia('(min-width: 768px)').matches) {
      focusOnRevealRef.current = true;
      if (inputMode !== 'keyboard') onInputModeChange?.('keyboard');
    }
    setIsEnglishVisible(true);
  };

  // 힌트, 정답 또는 채점 피드백을 표시할 때 문장도 엽니다.
  useEffect(() => {
    if (showHint || showAnswer || quizMode === 'grading' || spellingAttempt > 0 || missedVoiceKeywords.length > 0) {
      setIsEnglishVisible(true);
    }
  }, [showHint, showAnswer, quizMode, spellingAttempt, missedVoiceKeywords.length]);

  // userAnswer 변경 로그
  useEffect(() => {
  }, [userAnswer, keywordInputs, gradingResult]);
  if (!question) {
    return (
      <div className="flex-1 flex items-center justify-center p-4">
        <p className="text-text-secondary">문제를 불러오는 중...</p>
      </div>
    );
  }
  return (
    <main className={`flex-1 overflow-y-auto p-3 md:p-4 -webkit-overflow-scrolling-touch ${inputMode === 'voice' && quizMode === 'solving' ? 'pb-[calc(16rem+env(safe-area-inset-bottom))] md:pb-[calc(16rem+env(safe-area-inset-bottom))]' : 'pb-32 md:pb-32'}`}>
      {/* 퀴즈 박스 */}
      <div className={`rounded-brand shadow-soft p-3 mb-3 md:p-4 md:mb-4 transition-colors duration-200 ${inputMode === 'keyboard' && quizMode === 'solving' && submittedSpellingInputs !== null ? 'bg-rose-50 ring-1 ring-rose-100' : 'bg-white'}`}>
        {/* Day, 카테고리, 문제 번호 + 즐겨찾기/틀린 문제 버튼 */}
        <div className="flex items-center justify-between gap-2 mb-3 md:mb-4">
          <div className="flex flex-wrap gap-1.5 md:gap-2">
            <span className="px-2 py-1 md:px-3 md:py-1.5 bg-primary text-white rounded-full text-xs md:text-sm font-bold shadow-soft">
              Day{question.day}
            </span>
            {question.questionNumber != null && (
              <span className="px-2 py-1 md:px-3 md:py-1.5 bg-primary text-white rounded-full text-xs md:text-sm font-bold shadow-soft">
                No.{question.questionNumber}
              </span>
            )}
            <span className="px-2 py-1 md:px-3 md:py-1.5 bg-primary text-white rounded-full text-xs md:text-sm font-bold shadow-soft">
              {getCategoryName(question.categoryId)}
            </span>
          </div>
          {/* 오른쪽: 즐겨찾기/틀린 문제 버튼 */}
          <div className="flex shrink-0 gap-1" data-onboarding="favorite-star">
            <IconButton
              icon={getIcon(isFavorite ? 'fluent:bookmark-24-filled' : 'fluent:bookmark-24-regular', {
                size: 'md',
                className: `transition-colors ${isFavorite ? 'text-orange-500' : 'text-text-secondary'}`
              })}
              aria-label={isFavorite ? '즐겨찾기 해제' : '즐겨찾기 추가'}
              aria-pressed={isFavorite}
              sound="favorite"
              onClick={onFavoriteToggle}
              variant="ghost"
              className="!px-1 !py-1 md:!px-2"
            />
            <IconButton
              icon={getIcon(isStarred ? 'fluent:notebook-24-filled' : 'fluent:notebook-24-regular', {
                size: 'md',
                className: `transition-colors ${isStarred ? 'text-violet-500' : 'text-text-secondary'}`
              })}
              aria-label={isStarred ? '틀린 문제에서 해제' : '틀린 문제에 추가'}
              aria-pressed={isStarred}
              sound="select"
              onClick={onStarToggle}
              variant="ghost"
              className="!px-1 !py-1 md:!px-2"
            />
          </div>
        </div>
        {/* 문제 영역 */}
        <div className="mb-5">
          {question.context && (
            <div className="text-sm text-text-secondary mb-3 leading-relaxed">
              {question.context}
            </div>
          )}
          <div className="text-lg leading-relaxed text-text-primary font-medium">
            {question.korean}
          </div>
        </div>
        {/* 정답 영역 */}
        <div className="pt-4 border-t border-dashed border-gray-border">
          {!isEnglishVisible && (
            <button
              type="button"
              aria-expanded={false}
              aria-controls="quiz-english-sentence"
              onClick={handleRevealQuiz}
              className="w-full rounded-xl bg-background px-4 py-6 text-center text-sm text-text-secondary transition-colors hover:bg-accent-pale active:bg-accent-pale focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className="quiz-reveal-prompt inline-flex items-center gap-2 text-base font-bold text-primary">
                <span aria-hidden="true" className="text-2xl">🐣</span>
                <span>퀴즈보기</span>
              </span>
            </button>
          )}
          <div
            id="quiz-english-sentence"
            ref={englishSentenceRef}
            hidden={!isEnglishVisible}
            onClick={(event) => {
              // 빈칸 입력과 음성 모드의 빈칸 선택은 기존 동작을 유지합니다.
              if (event.target.closest('input, [data-quiz-blank]')) return;
              setIsEnglishVisible(false);
            }}
          >
          <div className="text-base leading-relaxed text-text-primary flex flex-wrap items-center gap-1 cursor-pointer">
            {question.english?.split(' ').map((word, index) => {
              const cleanWord = word.replace(/[.,!?]/g, '');
              const isKeyword = question.keywords?.some(keyword =>
                cleanWord.toLowerCase() === keyword.toLowerCase()
              );
              const punctuation = word.match(/[.,!?]+$/)?.[0] || '';
              if (isKeyword && inputMode === 'keyboard' && quizMode === 'solving') {
                // 키보드 모드의 문제풀이 모드에서는 input field 표시
                const keywordKey = cleanWord.toLowerCase();
                const userInput = keywordInputs[keywordKey] || '';
                const hasUserInput = userInput.length > 0;

                // 힌트/정답 표시 값 계산 (힌트/정답이 사용자 입력보다 우선)
                const getDisplayValue = () => {
                  if (showAnswer) return cleanWord;     // 정답보기: 전체 단어
                  if (showHint) return cleanWord.charAt(0) + '_'.repeat(cleanWord.length - 1);  // 힌트보기: 첫 글자 + 언더스코어
                  if (hasUserInput) return userInput;  // 사용자 입력이 있으면 그대로
                  return '';
                };

                const displayValue = getDisplayValue();
                const isShowingHintOrAnswer = showHint || showAnswer;

                return (
                  <span key={index} className="inline-flex items-center">
                    <span className="relative inline-flex">
                    <SpellingFeedback
                      id={`spelling-${index}`}
                      value={submittedSpellingInputs?.[keywordKey] ?? ''}
                      answer={cleanWord}
                      hidden={isShowingHintOrAnswer || submittedSpellingInputs === null}
                    />
                    <input
                      type="text"
                      aria-label="빈칸 답변"
                      aria-describedby={`spelling-${index}`}
                      autoComplete="off"
                      autoCorrect="off"
                      spellCheck={false}
                      value={displayValue}
                      onChange={(e) => onKeywordInputChange?.(keywordKey, e.target.value)}
                      onKeyDown={(e) => onKeywordKeyDown?.(keywordKey, userInput, e)}
                      onFocus={() => {
                        // 포커스 시 힌트/정답 해제
                        if (isShowingHintOrAnswer && onClearHintAnswer) {
                          onClearHintAnswer();
                        }
                      }}
                      className={`px-1 py-1 rounded font-semibold border-2 focus:border-primary focus:outline-none min-w-[60px] max-w-[140px] placeholder:text-transparent text-center ${
                        isShowingHintOrAnswer
                          ? 'bg-yellow-100 border-yellow-200 text-gray-500'  // 힌트/정답 표시 중
                          : 'bg-yellow-200 border-yellow-300'  // 일반 입력 상태
                      }`}
                      style={{
                        width: `${Math.max(cleanWord.length * 10 + 12, 70)}px`,  // 항상 동일한 크기
                        backgroundImage: isShowingHintOrAnswer ? 'none' : 'linear-gradient(to right, #9ca3af 0%, #9ca3af 100%)',
                        backgroundSize: 'calc(100% - 12px) 2px',
                        backgroundPosition: 'center bottom 6px',
                        backgroundRepeat: 'no-repeat'
                      }}
                      placeholder=""
                      data-keyword={keywordKey}
                    />
                    </span>
                    {punctuation && <span className="ml-0.5">{punctuation}</span>}
                  </span>
                );
              } else if (isKeyword && quizMode === 'solving') {
                // 음성 모드의 문제풀이 모드
                const keywordKey = cleanWord.toLowerCase();
                const isMissed = missedVoiceKeywords.some(keyword => keyword.toLowerCase().trim() === keywordKey);
                const hasInput = !isMissed && keywordInputs[keywordKey];
                const isCorrect = gradingResult?.keywordResults?.[keywordKey]?.isCorrect;

                // 힌트/정답 표시 값 계산 (음성 모드) - 힌트/정답이 사용자 입력보다 우선
                const getVoiceDisplayValue = () => {
                  if (showAnswer) return cleanWord;  // 정답보기: 전체 단어
                  if (showHint) return cleanWord.charAt(0) + '_'.repeat(cleanWord.length - 1);  // 힌트보기: 첫 글자 + 언더스코어
                  if (hasInput) return cleanWord;  // 사용자 입력이 있으면 정답 표시
                  return '_'.repeat(cleanWord.length);  // 기본: 언더스코어
                };

                const voiceDisplayValue = getVoiceDisplayValue();
                const isShowingHintOrAnswerVoice = showHint || showAnswer;

                // 빈칸 클릭 시 키보드 모드로 전환 + 해당 키워드 전달
                const handleBlankClick = () => {
                  if (!hasInput && onInputModeChange) {
                    // 키워드를 함께 전달하여 해당 input에 포커스되도록 함
                    onInputModeChange('keyboard', cleanWord.toLowerCase());
                  }
                };

                return (
                  <span
                    key={index}
                    data-quiz-blank
                    onClick={handleBlankClick}
                    className={`px-2 py-0.5 rounded font-semibold cursor-pointer hover:opacity-80 transition-opacity ${
                      hasInput
                        ? isCorrect
                          ? 'bg-green-200 text-green-800'  // 정답이면 초록색
                          : 'bg-yellow-200 text-gray-800'   // 입력됐지만 채점 전이면 노란색
                        : isShowingHintOrAnswerVoice
                          ? 'bg-yellow-100 text-gray-500'  // 힌트/정답 표시 중
                          : 'bg-yellow-100 text-gray-400'      // 아직 입력 안 됐으면 연한 노란색
                    } ${isMissed && !isShowingHintOrAnswerVoice ? 'quiz-missed-voice-blank' : ''}`}
                  >
                    {isMissed && !isShowingHintOrAnswerVoice && <span className="sr-only">맞히지 못한 빈칸 </span>}
                    {voiceDisplayValue}
                    {punctuation}
                  </span>
                );
              } else if (isKeyword) {
                // 채점 모드에서는 원래 단어 표시 (노란색 배경)
                return (
                  <span
                    key={index}
                    className="bg-yellow-200 px-1 py-0.5 rounded font-semibold"
                  >
                    {word}
                  </span>
                );
              } else {
                // 일반 단어
                return (
                  <span key={index}>
                    {word}
                  </span>
                );
              }
            }).reduce((acc, curr, index) => {
              if (index === 0) return [curr];
              return [...acc, ' ', curr];
            }, [])}
          </div>
          </div>
        </div>
        {/* 힌트/정답은 이제 노란색 blank 안에 직접 표시됨 */}
      </div>
      {/* 사용자 답변 박스 */}
      <div className="bg-white rounded-brand shadow-soft p-3 md:p-4 md:relative min-h-[80px]">
        {/* 모바일: 첫째 줄 - 내 답변 + 입력 모드 토글 */}
        <div className="flex items-center justify-between mb-2 md:block">
          <div className="text-xs text-text-secondary flex items-center gap-2">
            {gradingResult?.isAllCorrect && (
              <span className="inline-flex items-center">
                {getIcon('noto:check-mark', { size: 'sm' })}
              </span>
            )}
            <span>내 답변</span>
          </div>
          {/* 입력 모드 토글 - 모바일: inline, 데스크탑: absolute */}
          <div className="flex items-center rounded-xl bg-[#f1f4f8] p-1 md:absolute md:top-3 md:right-3" role="group" aria-label="답변 입력 방식" data-onboarding="input-mode">
            <button
              type="button"
              aria-pressed={inputMode === 'voice'}
              onClick={() => onInputModeChange('voice')}
              className={`min-h-6 px-2.5 py-1 rounded-lg text-[11px] leading-4 font-semibold transition-all duration-200 flex items-center justify-center gap-1.5 focus-visible:outline-primary ${
                inputMode === 'voice'
                  ? 'bg-white text-[#00a78b] shadow-sm'
                  : 'text-text-secondary'
              }`}
            >
              <svg aria-hidden="true" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect x="9" y="2" width="6" height="12" rx="3" />
                <path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M9 22h6" />
              </svg>
              <span>음성</span>
            </button>
            <button
              type="button"
              aria-pressed={inputMode === 'keyboard'}
              onClick={() => onInputModeChange('keyboard')}
              className={`min-h-6 px-2.5 py-1 rounded-lg text-[11px] leading-4 font-semibold transition-all duration-200 flex items-center justify-center gap-1.5 focus-visible:outline-primary ${
                inputMode === 'keyboard'
                  ? 'bg-white text-[#00a78b] shadow-sm'
                  : 'text-text-secondary'
              }`}
            >
              <svg aria-hidden="true" width="14" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="5" width="20" height="14" rx="2" />
                <path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M6 12h.01M10 12h.01M14 12h.01M18 12h.01M7 16h10" />
              </svg>
              <span>키보드</span>
            </button>
          </div>
        </div>
        {/* 둘째 줄: 안내 텍스트 또는 사용자 답변 */}
        <div className="text-base leading-relaxed text-text-primary min-h-[24px]">
          {isVoiceListening ? (
            <span className="text-primary italic animate-pulse">
              {userAnswer || (voiceStatus === 'starting' ? '🎤 녹음을 시작하고 있습니다...'
                : voiceStatus === 'stopping' ? '🎤 인식 결과를 확인하고 있습니다...' : '🎤 이제 말씀하세요')}
            </span>
          ) : userAnswer ? (
            inputMode === 'voice' && gradingResult?.matchedKeywords?.length
              ? getVoiceAnswerParts(userAnswer, gradingResult.matchedKeywords).map(({ text, matched }, index) =>
                matched ? <strong key={index} className="font-bold text-emerald-800">{text}</strong> : text)
              : userAnswer
          ) : (
            <span className="text-text-secondary italic text-sm">
              {inputMode === 'keyboard'
                ? isEnglishVisible
                  ? '노란 박스를 클릭해서 답변을 작성하세요'
                  : '먼저 말해본 뒤, 영어 문장을 열어 빈칸을 채워보세요'
                : '아래 정답말하기 버튼을 눌러주세요'
              }
            </span>
          )}
        </div>
      </div>
    </main>
  );
};
