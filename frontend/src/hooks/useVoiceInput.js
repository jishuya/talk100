import { useState, useEffect, useCallback, useRef } from 'react';
import { setEffectRecording } from '../utils/soundEffects';
import { createVoiceRecognition } from '../utils/voiceRecognition';

export const useVoiceInput = ({ enabled = false } = {}) => {
  const [state, setState] = useState({
    status: 'idle', transcript: '', interimTranscript: '', error: null
  });
  const [isSupported, setIsSupported] = useState(false);
  const controllerRef = useRef(null);

  useEffect(() => {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    setIsSupported(Boolean(Recognition));
    if (!Recognition) return;
    const controller = createVoiceRecognition(Recognition, setState, setEffectRecording);
    controllerRef.current = controller;
    return () => {
      controllerRef.current = null;
      controller.dispose();
    };
  }, []);

  useEffect(() => {
    if (!enabled) {
      controllerRef.current?.reset();
      return;
    }
    const cancelWhenHidden = () => {
      if (document.visibilityState === 'hidden') controllerRef.current?.reset();
    };
    document.addEventListener('visibilitychange', cancelWhenHidden);
    return () => document.removeEventListener('visibilitychange', cancelWhenHidden);
  }, [enabled]);

  const startListening = useCallback(() => {
    if (enabled && document.visibilityState !== 'hidden') controllerRef.current?.start();
  }, [enabled]);
  const stopListening = useCallback(() => controllerRef.current?.stop(), []);
  const resetTranscript = useCallback(() => controllerRef.current?.reset(), []);

  return {
    ...state,
    isListening: state.status !== 'idle',
    isSupported,
    startListening,
    stopListening,
    resetTranscript
  };
};
