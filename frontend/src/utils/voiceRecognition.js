// Keep browser lifecycle logic separate so mobile event ordering can be tested.
export const createVoiceRecognition = (Recognition, onChange, onRecording) => {
  let recognition = null;
  let disposed = false;
  let acceptingResults = false;
  let timeout;
  let automaticStop = false;
  let state = { status: 'idle', transcript: '', interimTranscript: '', error: null };
  const update = patch => {
    state = { ...state, ...patch };
    if (!disposed) onChange(state);
  };
  const errors = {
    'no-speech': '음성이 감지되지 않았습니다. 다시 시도해주세요.',
    'audio-capture': '마이크를 사용할 수 없습니다. 다른 앱의 마이크 사용 여부를 확인해주세요.',
    'not-allowed': '마이크 권한이 필요합니다. 브라우저 설정에서 마이크 권한을 허용해주세요.',
    'service-not-allowed': '이 환경에서는 음성인식 서비스를 사용할 수 없습니다. 다른 브라우저에서 시도해주세요.',
    network: '음성인식 서비스에 연결하지 못했습니다. 인터넷 연결을 확인해주세요.',
    'language-not-supported': '이 환경에서는 영어 음성인식을 지원하지 않습니다.'
  };
  const completedTranscript = () => state.transcript ||
    (automaticStop ? state.interimTranscript : '');
  const finish = (current, error) => {
    if (recognition !== current || disposed) return;
    clearTimeout(timeout);
    recognition = null;
    acceptingResults = false;
    onRecording(false);
    update({ status: 'idle', transcript: error ? state.transcript : completedTranscript(), interimTranscript: '', error });
  };
  const abort = current => {
    try {
      current.abort();
    } catch {
      // The browser may have already closed the session.
    }
  };
  const recoverAfter = (current, delay, getError) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => {
      finish(current, getError());
      abort(current);
    }, delay);
  };
  const stop = () => {
    if (!recognition || state.status === 'stopping') return;
    const current = recognition;
    update({ status: 'stopping' });
    const getError = () => state.error || (acceptingResults && !completedTranscript()
      ? '음성 인식 결과를 받지 못했습니다. 다시 시도해주세요.' : null);
    recoverAfter(current, 5000, getError);
    try {
      // stop() can still deliver a final result before onend.
      current.stop();
    } catch {
      finish(current, getError());
      abort(current);
    }
  };
  return {
    start() {
      if (disposed || state.status !== 'idle') return;
      acceptingResults = true;
      automaticStop = false;
      update({ status: 'starting', transcript: '', interimTranscript: '', error: null });
      onRecording(true);
      try {
        const current = new Recognition();
        recognition = current;
        current.lang = 'en-US';
        current.continuous = true;
        current.interimResults = true;
        current.maxAlternatives = 1;
        // Service startup alone does not confirm that microphone capture began.
        current.onstart = () => {};
        const markCapturing = () => {
          if (recognition !== current || disposed || !acceptingResults) return;
          if (state.status === 'starting') {
            clearTimeout(timeout);
            update({ status: 'listening' });
          }
        };
        current.onaudiostart = markCapturing;
        // These also prove capture started if a browser omits audiostart.
        const scheduleStop = () => {
          if (recognition !== current || disposed || !acceptingResults ||
              state.status !== 'listening') return;
          clearTimeout(timeout);
          timeout = setTimeout(() => {
            automaticStop = true;
            stop();
          }, 1000);
        };
        const resumeListening = () => {
          markCapturing();
          if (recognition !== current || !acceptingResults || state.status !== 'listening') return;
          clearTimeout(timeout);
        };
        current.onsoundstart = resumeListening;
        current.onspeechstart = resumeListening;
        current.onspeechend = scheduleStop;
        current.onsoundend = () => {
          if (state.transcript || state.interimTranscript) scheduleStop();
        };
        current.onresult = event => {
          if (recognition !== current || disposed || !acceptingResults) return;
          markCapturing();
          const final = [];
          const interim = [];
          // results contains the whole session; resultIndex is only the changed index.
          for (let i = 0; i < event.results.length; i++) {
            const result = event.results[i];
            (result.isFinal ? final : interim).push(result[0].transcript.trim());
          }
          update({ transcript: final.join(' '), interimTranscript: interim.join(' '), error: null });
          // Some browsers emit speechstart without ever emitting speechend.
          if (state.transcript || state.interimTranscript) scheduleStop();
        };
        current.onerror = event => {
          if (recognition !== current || disposed) return;
          acceptingResults = false;
          update({ interimTranscript: '', error: event.error === 'aborted' ? null :
            errors[event.error] || `음성 인식 오류: ${event.error}` });
          recoverAfter(current, 3000, () => state.error);
        };
        current.onend = () => {
          if (recognition !== current || disposed) return;
          const error = acceptingResults && !completedTranscript() ? errors['no-speech'] : state.error;
          finish(current, error);
        };
        recoverAfter(current, 20000, () =>
          '마이크 연결 시간이 초과되었습니다. 마이크 권한을 확인하고 다시 시도해주세요.');
        current.start();
      } catch {
        clearTimeout(timeout);
        recognition = null;
        acceptingResults = false;
        onRecording(false);
        update({ status: 'idle', error: '음성 인식을 시작할 수 없습니다. 다시 시도해주세요.' });
      }
    },
    stop,
    reset() {
      acceptingResults = false;
      update({ transcript: '', interimTranscript: '', error: null });
      if (recognition && state.status !== 'stopping') {
        const current = recognition;
        update({ status: 'stopping' });
        recoverAfter(current, 3000, () => state.error);
        abort(current);
      }
    },
    dispose() {
      disposed = true;
      clearTimeout(timeout);
      acceptingResults = false;
      const current = recognition;
      recognition = null;
      if (current) abort(current);
      onRecording(false);
    }
  };
};
